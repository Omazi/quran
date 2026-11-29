/**
 * The follow when Whisper is slow (docs/DECISIONS.md, D72): the iOS check's simulator takes about
 * 3.2 s per reading, far more than the 0.8 s between readings the follow asks for (D70). Here the
 * fake Whisper takes `READING_MS` of the audio clock per reading: the microphone keeps sending
 * audio while it reads, as on a phone.
 */
import type { SpeechEndReason } from '@/domain/listening';

import { SPEECH_ENGINE_CONFIG } from '../config';
import {
  createWhisperSpeechEngine,
  type AudioListeners,
  type EngineTimers,
  type Transcriber,
} from '../whisper-speech-engine';

const { chunkMs, sampleRate, phraseEndSilenceMs, tailSilenceMs } = SPEECH_ENGINE_CONFIG;
const FOLLOW_EVERY_MS = SPEECH_ENGINE_CONFIG.follow.passEveryMs;
const SAMPLES_PER_CHUNK = (sampleRate * chunkMs) / 1000;
/** One reading on the CI simulator, rounded (D72: 3.1 to 3.4 s). */
const READING_MS = 3000;
/** The fake hears one word per this much audio. */
const MS_PER_WORD = 400;
const WORDS = ['قُلْ', 'هُوَ', 'اللَّهُ', 'أَحَدٌ', 'اللَّهُ', 'الصَّمَدُ', 'لَمْ', 'يَلِدْ', 'وَلَمْ', 'يُولَدْ'];

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const msOf = (samples: Int16Array) => (samples.length * 1000) / sampleRate;

function voiceChunk(): Int16Array {
  const samples = new Int16Array(SAMPLES_PER_CHUNK);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 0.1 * 32767);
  }
  return samples;
}

/** No timer of the engine ever fires here: the limits on the clock are not under test. */
const STILL_TIMERS: EngineTimers = { setTimeout: () => 0, clearTimeout: () => undefined };

interface Reading {
  startedAt: number;
  endedAt: number | null;
  audioMs: number;
}

/**
 * A phone whose Whisper takes `readingMs` per reading. `feed` sends audio one chunk at a time and
 * moves the clock; a reading whose time is up answers before the next chunk.
 */
function slowPhone(readingMs: number) {
  let now = 0;
  let listeners: AudioListeners | null = null;
  let running = 0;
  let mostAtOnce = 0;
  const readings: Reading[] = [];
  const pending: { doneAt: number; answer: () => void }[] = [];

  async function answerDue(): Promise<void> {
    for (;;) {
      const due = pending.findIndex((reading) => reading.doneAt <= now);
      if (due < 0) return;
      const [reading] = pending.splice(due, 1);
      reading!.answer();
      for (let i = 0; i < 5; i += 1) await settle();
    }
  }

  const transcriber: Transcriber = {
    prepare: async () => undefined,
    transcribe(samples) {
      const reading: Reading = { startedAt: now, endedAt: null, audioMs: msOf(samples) };
      readings.push(reading);
      running += 1;
      mostAtOnce = Math.max(mostAtOnce, running);
      return new Promise<string>((resolve) => {
        pending.push({
          doneAt: now + readingMs,
          answer: () => {
            running -= 1;
            reading.endedAt = now;
            resolve(` ${WORDS.slice(0, Math.floor(reading.audioMs / MS_PER_WORD)).join(' ')}`);
          },
        });
      });
    },
  };

  return {
    transcriber,
    readings,
    mostAtOnce: () => mostAtOnce,
    isOpen: () => listeners !== null,
    capture: {
      getPermission: async () => 'granted' as const,
      requestPermission: async () => 'granted' as const,
      start: async (given: AudioListeners) => {
        listeners = given;
      },
      stop: async () => {
        listeners = null;
      },
    },
    async feed(kind: 'voice' | 'silence', ms: number) {
      for (let elapsed = 0; elapsed < ms; elapsed += chunkMs) {
        await answerDue();
        listeners?.onAudio(kind === 'voice' ? voiceChunk() : new Int16Array(SAMPLES_PER_CHUNK));
        now += chunkMs;
        for (let i = 0; i < 5; i += 1) await settle();
      }
      await answerDue();
    },
    /** Lets the clock run without any audio (the microphone closed), until the readings end. */
    async wait(ms: number) {
      for (let elapsed = 0; elapsed < ms; elapsed += chunkMs) {
        now += chunkMs;
        await answerDue();
      }
    },
  };
}

function followEngine(phone: ReturnType<typeof slowPhone>) {
  const engine = createWhisperSpeechEngine({
    capture: phone.capture,
    transcriber: phone.transcriber,
    mode: 'follow',
    timers: STILL_TIMERS,
  });
  const heard: string[] = [];
  const ends: SpeechEndReason[] = [];
  engine.onWords((words) => heard.push(...words));
  engine.onEnd((reason) => ends.push(reason));
  return { engine, heard, ends };
}

describe('slow readings (D72)', () => {
  it('never queues readings: one at a time, even when a reading takes 3 s', async () => {
    const phone = slowPhone(READING_MS);
    const { engine } = followEngine(phone);
    await engine.start();
    await phone.feed('voice', 12_000);
    expect(phone.readings.length).toBeGreaterThanOrEqual(3);
    expect(phone.mostAtOnce()).toBe(1);
  });

  it('starts the next reading as soon as the previous ends when readings are slower than the pace', async () => {
    const phone = slowPhone(READING_MS);
    const { engine } = followEngine(phone);
    await engine.start();
    await phone.feed('voice', 12_000);
    const done = phone.readings.filter((reading) => reading.endedAt !== null);
    for (let i = 1; i < done.length; i += 1) {
      // Within one chunk of audio: the reading waits for nothing.
      expect(phone.readings[i]!.startedAt - done[i - 1]!.endedAt!).toBeLessThanOrEqual(chunkMs);
    }
  });

  it('gives each reading the latest audio, not the audio of a reading that waited', async () => {
    const phone = slowPhone(READING_MS);
    const { engine } = followEngine(phone);
    await engine.start();
    await phone.feed('voice', 12_000);
    for (const reading of phone.readings) {
      // All the voice heard when the reading started, as far as the phrase goes.
      expect(reading.audioMs).toBeGreaterThanOrEqual(reading.startedAt);
    }
  });

  it('keeps the pace of the follow when readings are quicker than it', async () => {
    const phone = slowPhone(200);
    const { engine } = followEngine(phone);
    await engine.start();
    await phone.feed('voice', 4000);
    const starts = phone.readings.map((reading) => reading.startedAt);
    for (let i = 1; i < starts.length; i += 1) {
      expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(FOLLOW_EVERY_MS);
    }
  });

  it('does not read again audio it has just read: a pause reuses the last reading', async () => {
    const phone = slowPhone(200);
    const { engine, heard } = followEngine(phone);
    await engine.start();
    // 1 s of voice, then a pause: a reading starts once the audio to read ends with its tail of
    // silence (the reading of the phrase as it will close); the close then has nothing new.
    await phone.feed('voice', 1000);
    await phone.feed('silence', phraseEndSilenceMs + FOLLOW_EVERY_MS + 1000);
    const lastTwo = phone.readings.slice(-2).map((reading) => reading.audioMs);
    expect(lastTwo[1]).not.toBe(lastTwo[0]);
    expect(heard).toEqual(WORDS.slice(0, Math.floor((1000 + tailSilenceMs) / MS_PER_WORD)));
  });

  it('gives the last words of a phrase without waiting for a second slow reading of the same audio', async () => {
    const phone = slowPhone(READING_MS);
    const { engine, heard } = followEngine(phone);
    await engine.start();
    // The first reading runs from 0.8 s to 3.8 s. The voice ends at 3.4 s: the second reading
    // starts at 3.8 s on the audio as the phrase will close (3.4 s and its 0.3 s of silence), and
    // ends at 6.8 s. The phrase then closes on its words, without a third reading until 9.8 s.
    const voiceMs = 3400;
    await phone.feed('voice', voiceMs);
    await phone.feed('silence', READING_MS + 500);
    expect(heard).toEqual(WORDS.slice(0, Math.floor((voiceMs + tailSilenceMs) / MS_PER_WORD)));
    expect(phone.readings).toHaveLength(2);
  });

  it('when told to finish, closes the microphone at once, then still reads what was heard', async () => {
    const phone = slowPhone(READING_MS);
    const { engine, heard, ends } = followEngine(phone);
    await engine.start();
    await phone.feed('voice', 2500);
    // A reading is under way; the person taps stop.
    engine.finish?.();
    await settle();
    expect(phone.isOpen()).toBe(false);
    expect(ends).toEqual([]);
    await phone.wait(3 * READING_MS);
    expect(heard).toEqual(WORDS.slice(0, Math.floor(2500 / MS_PER_WORD)));
    expect(ends).toEqual(['finished']);
  });

  it('when told to finish, no audio that comes after is read', async () => {
    const phone = slowPhone(READING_MS);
    const { engine } = followEngine(phone);
    await engine.start();
    await phone.feed('voice', 2500);
    engine.finish?.();
    await phone.feed('voice', 3 * READING_MS);
    expect(Math.max(...phone.readings.map((reading) => reading.audioMs))).toBeLessThanOrEqual(
      2500 + tailSilenceMs,
    );
  });
});
