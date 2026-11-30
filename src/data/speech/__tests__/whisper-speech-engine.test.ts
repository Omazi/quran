import {
  SpeechEngineError,
  failureOf,
  type MicrophonePermission,
  type SpeechEndReason,
} from '@/domain/listening';

import { SPEECH_ENGINE_CONFIG } from '../config';
import {
  createWhisperSpeechEngine as createEngineWithClock,
  type AudioCapture,
  type AudioListeners,
  type Transcriber,
} from '../whisper-speech-engine';

/**
 * The engine on a clock that never moves unless a test moves it: the limits counted on the clock
 * (no sound, a reading that hangs) stay out of the tests about audio, and leave no timer behind.
 */
function createWhisperSpeechEngine(
  options: Parameters<typeof createEngineWithClock>[0],
): ReturnType<typeof createEngineWithClock> {
  return createEngineWithClock({ timers: manualTimers(), ...options });
}

const { chunkMs, sampleRate, passEveryMs, phraseEndSilenceMs } = SPEECH_ENGINE_CONFIG;
const SAMPLES_PER_CHUNK = (sampleRate * chunkMs) / 1000;

function voiceChunk(): Int16Array {
  const samples = new Int16Array(SAMPLES_PER_CHUNK);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 0.1 * 32767);
  }
  return samples;
}
const silentChunk = () => new Int16Array(SAMPLES_PER_CHUNK);

/** Lets the engine's promises run. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

interface FakeCapture extends AudioCapture {
  readonly isOpen: () => boolean;
  /** Sends `ms` of voice or silence, one chunk at a time, letting the engine work in between. */
  readonly feed: (kind: 'voice' | 'silence', ms: number) => Promise<void>;
  readonly endFromSystem: (reason: SpeechEndReason) => void;
  readonly stopCalls: () => number;
}

function fakeCapture(
  permission: MicrophonePermission = 'granted',
  answer: MicrophonePermission = 'granted',
): FakeCapture {
  let current = permission;
  let listeners: AudioListeners | null = null;
  let stops = 0;
  return {
    getPermission: async () => current,
    requestPermission: async () => {
      if (current === 'undetermined') current = answer;
      return current;
    },
    start: async (given) => {
      listeners = given;
    },
    stop: async () => {
      stops += 1;
      listeners = null;
    },
    isOpen: () => listeners !== null,
    feed: async (kind, ms) => {
      for (let elapsed = 0; elapsed < ms; elapsed += chunkMs) {
        listeners?.onAudio(kind === 'voice' ? voiceChunk() : silentChunk());
        await settle();
      }
    },
    endFromSystem: (reason) => listeners?.onEnd(reason, reason === 'failed' ? 'broke' : undefined),
    stopCalls: () => stops,
  };
}

const SURAH_112 = ['قُلْ', 'هُوَ', 'اللَّهُ', 'أَحَدٌ', 'اللَّهُ', 'الصَّمَدُ'];

/**
 * A transcriber that hears one word of 112:1–2 for every 400 ms of audio it is given, as Whisper
 * would on a recitation that grows. It records how much audio each pass received.
 */
function fakeTranscriber(words: readonly string[] = SURAH_112) {
  const passes: number[] = [];
  const transcriber: Transcriber & { passes: number[] } = {
    passes,
    prepare: jest.fn(async () => undefined),
    transcribe: jest.fn(async (samples: Int16Array) => {
      const ms = (samples.length * 1000) / sampleRate;
      passes.push(ms);
      return ` ${words.slice(0, Math.floor(ms / 400)).join(' ')}`;
    }),
  };
  return transcriber;
}

function record(engine: ReturnType<typeof createWhisperSpeechEngine>) {
  const heard: string[] = [];
  const levels: number[] = [];
  const ends: SpeechEndReason[] = [];
  engine.onWords((words) => heard.push(...words));
  engine.onLevel((level) => levels.push(level));
  engine.onEnd((reason) => ends.push(reason));
  return { heard, levels, ends };
}

describe('the microphone permission', () => {
  it('is the capture’s, asked only through it', async () => {
    const capture = fakeCapture('undetermined', 'denied');
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    expect(await engine.getMicrophonePermission()).toBe('undetermined');
    expect(await engine.requestMicrophonePermission()).toBe('denied');
    expect(await engine.getMicrophonePermission()).toBe('denied');
  });

  it('must be granted to start', async () => {
    const capture = fakeCapture('denied');
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    await expect(engine.start()).rejects.toThrow(/microphone/i);
    expect(capture.isOpen()).toBe(false);
  });
});

describe('starting', () => {
  it('loads the model before opening the microphone', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    await engine.start();
    expect(transcriber.prepare).toHaveBeenCalledTimes(1);
    expect(capture.isOpen()).toBe(true);
  });

  it('fails without opening the microphone when the model cannot be loaded', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    (transcriber.prepare as jest.Mock).mockRejectedValueOnce(new Error('no model file'));
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    await expect(engine.start()).rejects.toThrow('no model file');
    expect(capture.isOpen()).toBe(false);
  });
});

describe('listening', () => {
  it('gives the level of every piece of audio, from 0 to 1', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { levels } = record(engine);
    await engine.start();
    await capture.feed('silence', 200);
    await capture.feed('voice', 200);
    expect(levels).toHaveLength(4);
    expect(levels.slice(0, 2)).toEqual([0, 0]);
    expect(levels[2]).toBeGreaterThan(0.5);
    expect(levels[3]).toBeLessThanOrEqual(1);
  });

  it('never gives silence to Whisper, which would write words over it', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    await engine.start();
    await capture.feed('silence', 5000);
    expect(transcriber.transcribe).not.toHaveBeenCalled();
  });

  it('gives words while the recitation goes on, each once two passes agree on it', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    const { heard } = record(engine);
    await engine.start();
    await capture.feed('voice', passEveryMs);
    expect(heard).toEqual([]);
    await capture.feed('voice', passEveryMs);
    // Two passes, over 1.2 s and 2.4 s of voice: they agree on the first three words.
    expect(heard).toEqual(SURAH_112.slice(0, 3));
    expect(transcriber.passes.length).toBe(2);
  });

  it('gives the last words of a phrase as soon as the reciter pauses', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { heard } = record(engine);
    await engine.start();
    await capture.feed('voice', 1800);
    await capture.feed('silence', phraseEndSilenceMs + chunkMs);
    expect(heard).toEqual(SURAH_112.slice(0, 5));
  });

  it('starts each phrase afresh: the next phrase is transcribed alone', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    await engine.start();
    await capture.feed('voice', 1500);
    await capture.feed('silence', 1000);
    const passesOfFirstPhrase = transcriber.passes.length;
    await capture.feed('voice', passEveryMs);
    const [firstPassOfSecondPhrase] = transcriber.passes.slice(passesOfFirstPhrase);
    expect(firstPassOfSecondPhrase).toBeLessThanOrEqual(passEveryMs + 400);
  });

  it('closes a phrase that grows too long without a pause', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber, mode: 'follow' });
    await engine.start();
    await capture.feed('voice', SPEECH_ENGINE_CONFIG.maxPhraseMs + 3000);
    expect(Math.max(...transcriber.passes)).toBeLessThanOrEqual(
      SPEECH_ENGINE_CONFIG.maxPhraseMs + 1000,
    );
  });
});

describe('ending by itself, when finding a passage', () => {
  it('ends after a silence once a voice was heard, its last words given first', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const events: string[] = [];
    engine.onWords((words) => events.push(...words));
    engine.onEnd((reason) => events.push(`end:${reason}`));
    await engine.start();
    await capture.feed('voice', 1800);
    await capture.feed('silence', SPEECH_ENGINE_CONFIG.search.endAfterSilenceMs + chunkMs);
    expect(events).toEqual([...SURAH_112.slice(0, 5), 'end:finished']);
    expect(capture.isOpen()).toBe(false);
  });

  it('ends when no voice came at all, without transcribing anything', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    const { ends, heard } = record(engine);
    await engine.start();
    await capture.feed('silence', SPEECH_ENGINE_CONFIG.search.endWithoutVoiceMs + chunkMs);
    expect(ends).toEqual(['finished']);
    expect(heard).toEqual([]);
    expect(transcriber.transcribe).not.toHaveBeenCalled();
  });

  it('ends after its time limit even if the voice goes on', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { ends } = record(engine);
    await engine.start();
    await capture.feed('voice', SPEECH_ENGINE_CONFIG.search.maxListenMs + 2000);
    expect(ends).toEqual(['finished']);
  });

  it('finishes when told to (D55): the open phrase is read, its last words given, then the end', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const events: string[] = [];
    engine.onWords((words) => events.push(...words));
    engine.onEnd((reason) => events.push(`end:${reason}`));
    await engine.start();
    await capture.feed('voice', 1800);
    engine.finish?.();
    await settle();
    await settle();
    // 1.8 s of voice and no silence after it: the four words the fake hears in it, all given.
    expect(events).toEqual([...SURAH_112.slice(0, 4), 'end:finished']);
    expect(capture.isOpen()).toBe(false);
  });

  it('finishing is harmless when not listening', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { ends } = record(engine);
    expect(() => engine.finish?.()).not.toThrow();
    await engine.start();
    await engine.stop();
    engine.finish?.();
    await settle();
    expect(ends).toEqual([]);
  });

  it('when following a recitation, reads again sooner, for words lit sooner (D70)', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber, mode: 'follow' });
    await engine.start();
    const followEvery = SPEECH_ENGINE_CONFIG.follow.passEveryMs;
    expect(followEvery).toBeLessThan(passEveryMs);
    await capture.feed('voice', 3 * followEvery);
    expect(transcriber.passes.length).toBe(3);
    expect(transcriber.passes[1]! - transcriber.passes[0]!).toBeLessThanOrEqual(
      followEvery + chunkMs,
    );
  });

  it('when following a recitation, a held vowel read the same twice is not final until a word comes after it (D79)', async () => {
    // A reciter holds the alif of « ٱلنَّاسِ » (madd): two readings end on Whisper's guess, « النار ».
    const readings = ['برب', 'برب النار', 'برب النار', 'برب الناس'];
    const capture = fakeCapture();
    const transcriber: Transcriber = {
      prepare: async () => undefined,
      transcribe: async () => readings.shift() ?? 'برب الناس',
    };
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber,
      mode: 'follow',
      lastWordWaitsForMore: true,
    });
    const { heard } = record(engine);
    await engine.start();
    await capture.feed('voice', 4 * SPEECH_ENGINE_CONFIG.follow.passEveryMs);
    expect(heard).toEqual(['برب']);
    await capture.feed('silence', phraseEndSilenceMs + chunkMs);
    expect(heard).toEqual(['برب', 'الناس']);
  });

  it.each([
    ['finding a passage', 'search', 3 * passEveryMs],
    ['reciting by heart (Le prof)', 'follow', 3 * SPEECH_ENGINE_CONFIG.follow.passEveryMs],
  ] as const)(
    'when %s, two readings that agree give their last word (D79 is the reader’s only)',
    async (_, mode, ms) => {
      const readings = ['برب', 'برب النار', 'برب النار'];
      const capture = fakeCapture();
      const transcriber: Transcriber = {
        prepare: async () => undefined,
        transcribe: async () => readings.shift() ?? 'برب النار',
      };
      const engine = createWhisperSpeechEngine({ capture, transcriber, mode });
      const { heard } = record(engine);
      await engine.start();
      await capture.feed('voice', ms);
      expect(heard).toEqual(['برب', 'النار']);
    },
  );

  it('when finding a passage, reads again at the usual pace', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    await engine.start();
    await capture.feed('voice', 2 * passEveryMs);
    expect(transcriber.passes.length).toBe(2);
  });

  it('when following a recitation, keeps listening through a long pause', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: fakeTranscriber(),
      mode: 'follow',
    });
    const { ends } = record(engine);
    await engine.start();
    await capture.feed('voice', 1000);
    await capture.feed('silence', SPEECH_ENGINE_CONFIG.search.endAfterSilenceMs + 1000);
    expect(ends).toEqual([]);
    expect(capture.isOpen()).toBe(true);
  });
});

describe('ending because of something else', () => {
  it('says the system took the microphone away', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { ends } = record(engine);
    await engine.start();
    await capture.feed('voice', 300);
    capture.endFromSystem('interrupted');
    await settle();
    expect(ends).toEqual(['interrupted']);
    await capture.feed('voice', 2000);
    expect(ends).toEqual(['interrupted']);
  });

  it('fails, and closes the microphone, when Whisper fails', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    (transcriber.transcribe as jest.Mock).mockRejectedValueOnce(new Error('out of memory'));
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    const { ends } = record(engine);
    await engine.start();
    await capture.feed('voice', passEveryMs + chunkMs);
    expect(ends).toEqual(['failed']);
    expect(capture.isOpen()).toBe(false);
  });
});

describe('stopping', () => {
  it('closes the microphone; nothing is given after, not even the end', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { heard, levels, ends } = record(engine);
    await engine.start();
    await capture.feed('voice', passEveryMs);
    await engine.stop();
    expect(capture.isOpen()).toBe(false);
    const counts = [heard.length, levels.length];
    await capture.feed('voice', 3000);
    expect([heard.length, levels.length]).toEqual(counts);
    expect(ends).toEqual([]);
  });

  it('drops the words of a pass that was still running', async () => {
    const capture = fakeCapture();
    let finishPass: (text: string) => void = () => undefined;
    let calls = 0;
    const transcriber: Transcriber = {
      prepare: async () => undefined,
      // The first pass answers at once; the second, which would confirm its words, waits.
      transcribe: () => {
        calls += 1;
        if (calls === 1) return Promise.resolve('قُلْ هُوَ');
        return new Promise<string>((resolve) => {
          finishPass = resolve;
        });
      },
    };
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    const { heard } = record(engine);
    await engine.start();
    await capture.feed('voice', 2 * passEveryMs);
    expect(calls).toBe(2);
    await engine.stop();
    finishPass('قُلْ هُوَ');
    await settle();
    expect(heard).toEqual([]);
  });

  it('is harmless when not listening, and the engine can listen again', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { heard } = record(engine);
    await engine.stop();
    await engine.start();
    await capture.feed('voice', 1800);
    await engine.stop();
    heard.length = 0;
    await engine.start();
    await capture.feed('voice', 1800);
    await capture.feed('silence', 1000);
    expect(heard).toEqual(SURAH_112.slice(0, 5));
  });
});

/** A promise the test settles by hand. */
function deferred<T = void>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** What a start stopped before the microphone was open says (D87). */
const STOPPED_WHILE_STARTING = /stopped while it was starting/;

// Audit of 27 November 2026, I2: the screen closed while the model was loading, `stop()` did
// nothing, then `start()` went on and opened the microphone with no screen listening.
describe('stopping before the microphone is open', () => {
  it('during the model load: the microphone never opens', async () => {
    const capture = fakeCapture();
    const opened = jest.spyOn(capture, 'start');
    const loading = deferred();
    const transcriber: Transcriber = {
      prepare: () => loading.promise,
      transcribe: async () => '',
    };
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    const { ends } = record(engine);
    const starting = engine.start();
    await settle();
    await engine.stop();
    loading.resolve();
    // Told, never a silent success (D87): a caller still waiting must not show « J'écoute ».
    await expect(starting).rejects.toThrow(STOPPED_WHILE_STARTING);
    await settle();
    expect(opened).not.toHaveBeenCalled();
    expect(capture.isOpen()).toBe(false);
    expect(ends).toEqual([]);
  });

  it('during the permission check: the microphone never opens', async () => {
    const capture = fakeCapture();
    const opened = jest.spyOn(capture, 'start');
    const asking = deferred<MicrophonePermission>();
    capture.getPermission = () => asking.promise;
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const starting = engine.start();
    await engine.stop();
    asking.resolve('granted');
    await expect(starting).rejects.toThrow(STOPPED_WHILE_STARTING);
    await settle();
    expect(opened).not.toHaveBeenCalled();
    expect(capture.isOpen()).toBe(false);
  });

  it('while the microphone is opening: it is closed again at once', async () => {
    const capture = fakeCapture();
    const realStart = capture.start;
    const opening = deferred();
    capture.start = async (listeners) => {
      await opening.promise;
      await realStart(listeners);
    };
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { heard, ends } = record(engine);
    const starting = engine.start();
    await settle();
    await engine.stop();
    opening.resolve();
    await expect(starting).rejects.toThrow(STOPPED_WHILE_STARTING);
    await settle();
    expect(capture.isOpen()).toBe(false);
    await capture.feed('voice', 3000);
    expect(heard).toEqual([]);
    expect(ends).toEqual([]);
  });

  it('the rejection is a known failure, so a screen still waiting shows a calm message (D87)', async () => {
    const capture = fakeCapture();
    const loading = deferred();
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: { prepare: () => loading.promise, transcribe: async () => '' },
    });
    const starting = engine.start();
    await settle();
    await engine.stop();
    loading.resolve();
    const error = await starting.catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(SpeechEngineError);
    expect(failureOf(error)).toBe('unknown');
  });

  it('does not stand in the way of the next listening', async () => {
    const capture = fakeCapture();
    const loading = deferred();
    let loads = 0;
    const transcriber = fakeTranscriber();
    transcriber.prepare = () => {
      loads += 1;
      return loads === 1 ? loading.promise : Promise.resolve();
    };
    const engine = createWhisperSpeechEngine({ capture, transcriber });
    const { heard } = record(engine);
    const first = engine.start();
    await settle();
    await engine.stop();
    loading.resolve();
    await expect(first).rejects.toThrow(STOPPED_WHILE_STARTING);
    await engine.start();
    expect(capture.isOpen()).toBe(true);
    await capture.feed('voice', 1800);
    await capture.feed('silence', 1000);
    expect(heard).toEqual(SURAH_112.slice(0, 5));
  });
});

/** A clock moved by hand: the engine's limits on time, without waiting for them. */
function manualTimers() {
  let now = 0;
  let pending: { at: number; callback: () => void; id: number }[] = [];
  let next = 0;
  return {
    setTimeout: (callback: () => void, ms: number) => {
      next += 1;
      pending.push({ at: now + ms, callback, id: next });
      return next;
    },
    clearTimeout: (handle: unknown) => {
      pending = pending.filter(({ id }) => id !== handle);
    },
    advance: (ms: number) => {
      now += ms;
      const due = pending.filter(({ at }) => at <= now);
      pending = pending.filter(({ at }) => at > now);
      for (const { callback } of due) callback();
    },
  };
}

describe('what the screen is told while it listens', () => {
  function recordActivity(engine: ReturnType<typeof createWhisperSpeechEngine>) {
    const seen: { voice: boolean; transcribing: boolean; partial: readonly string[] }[] = [];
    engine.onActivity?.((activity) => seen.push(activity));
    return seen;
  }

  it('says a voice is heard as soon as one comes, and no longer after a pause', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const seen = recordActivity(engine);
    await engine.start();
    await capture.feed('silence', 300);
    expect(seen).toEqual([]);
    await capture.feed('voice', 100);
    expect(seen.at(-1)).toMatchObject({ voice: true });
    await capture.feed('silence', SPEECH_ENGINE_CONFIG.voiceHoldMs + chunkMs);
    expect(seen.at(-1)).toMatchObject({ voice: false });
  });

  it('says when Whisper reads, and shows the words not final yet', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const seen = recordActivity(engine);
    await engine.start();
    await capture.feed('voice', passEveryMs);
    expect(seen.some((activity) => activity.transcribing)).toBe(true);
    // The first pass gave three words, none final yet: all three are shown as not final.
    expect(seen.at(-1)).toMatchObject({ transcribing: false, partial: SURAH_112.slice(0, 3) });
    await capture.feed('voice', passEveryMs);
    // The second pass made those three final: only the words after them are still shown.
    expect(seen.at(-1)?.partial).toEqual(SURAH_112.slice(3, 6));
  });

  it('shows nothing pending once the phrase is closed', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const seen = recordActivity(engine);
    await engine.start();
    await capture.feed('voice', 1800);
    await capture.feed('silence', phraseEndSilenceMs + chunkMs);
    expect(seen.at(-1)).toEqual({ voice: false, transcribing: false, partial: [] });
  });
});

describe('the level', () => {
  it('is the native one when the module measures it, and the chunks’ own otherwise', async () => {
    let listeners: AudioListeners | null = null;
    const capture: AudioCapture = {
      ...fakeCapture(),
      start: async (given) => {
        listeners = given;
      },
    };
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const { levels } = record(engine);
    await engine.start();
    listeners!.onAudio(voiceChunk());
    expect(levels).toHaveLength(1);
    listeners!.onLevel?.(0.25);
    listeners!.onLevel?.(0.75);
    listeners!.onAudio(voiceChunk());
    expect(levels.slice(1)).toEqual([0.25, 0.75]);
  });
});

describe('nothing hangs without saying what broke', () => {
  it('fails with no-audio when the microphone opens but no sound comes', async () => {
    const timers = manualTimers();
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber(), timers });
    const ends: [string, string | undefined][] = [];
    engine.onEnd((reason, failure) => ends.push([reason, failure]));
    await engine.start();
    timers.advance(SPEECH_ENGINE_CONFIG.noAudioMs);
    await settle();
    expect(ends).toEqual([['failed', 'no-audio']]);
    expect(capture.isOpen()).toBe(false);
  });

  it('does not fail when sound came in time', async () => {
    const timers = manualTimers();
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber(), timers });
    const { ends } = record(engine);
    await engine.start();
    await capture.feed('silence', 100);
    timers.advance(SPEECH_ENGINE_CONFIG.noAudioMs);
    await settle();
    expect(ends).toEqual([]);
  });

  it('ends on the clock when the search outlasts its limit', async () => {
    const timers = manualTimers();
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber(), timers });
    const { ends } = record(engine);
    await engine.start();
    await capture.feed('voice', 300);
    timers.advance(SPEECH_ENGINE_CONFIG.search.maxListenMs + SPEECH_ENGINE_CONFIG.clockSlackMs);
    await settle();
    await settle();
    expect(ends).toEqual(['finished']);
  });

  // Audit of 27 November 2026, I2: in the reader the microphone had no limit while someone spoke.
  it('ends a recitation followed for too long, even while the voice goes on', async () => {
    expect(SPEECH_ENGINE_CONFIG.follow.maxListenMs).toBe(10 * 60 * 1000);
    const timers = manualTimers();
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: fakeTranscriber(),
      timers,
      mode: 'follow',
    });
    const { ends } = record(engine);
    await engine.start();
    await capture.feed('voice', 300);
    timers.advance(SPEECH_ENGINE_CONFIG.follow.maxListenMs - 1000);
    await settle();
    expect(ends).toEqual([]);
    timers.advance(1000 + SPEECH_ENGINE_CONFIG.clockSlackMs);
    await settle();
    await settle();
    expect(ends).toEqual(['finished']);
    expect(capture.isOpen()).toBe(false);
  });

  it('fails with transcription-failed when a reading does not answer', async () => {
    const timers = manualTimers();
    const capture = fakeCapture();
    const transcriber: Transcriber = {
      prepare: async () => undefined,
      transcribe: () => new Promise<string>(() => undefined),
    };
    const engine = createWhisperSpeechEngine({ capture, transcriber, timers });
    const ends: [string, string | undefined][] = [];
    engine.onEnd((reason, failure) => ends.push([reason, failure]));
    await engine.start();
    await capture.feed('voice', passEveryMs);
    timers.advance(SPEECH_ENGINE_CONFIG.transcribeTimeoutMs);
    await settle();
    await settle();
    expect(ends).toEqual([['failed', 'transcription-failed']]);
  });

  it('says the model failed when it cannot be loaded, and why in the diagnostics', async () => {
    const recorded: unknown[] = [];
    const transcriber = fakeTranscriber();
    (transcriber.prepare as jest.Mock).mockRejectedValueOnce(new Error('Failed to load the model'));
    const engine = createWhisperSpeechEngine({
      capture: fakeCapture(),
      transcriber,
      record: (update) => recorded.push(update),
    });
    await expect(engine.start()).rejects.toMatchObject({
      failure: 'model-failed',
      message: 'Failed to load the model',
    });
    expect(recorded).toContainEqual(
      expect.objectContaining({
        whisperLoaded: false,
        lastError: { failure: 'model-failed', message: 'Failed to load the model' },
      }),
    );
  });

  it('keeps the reason the transcriber gave (a missing model file)', async () => {
    const transcriber = fakeTranscriber();
    (transcriber.prepare as jest.Mock).mockRejectedValueOnce(
      new SpeechEngineError('model-missing', 'not in the app'),
    );
    const engine = createWhisperSpeechEngine({ capture: fakeCapture(), transcriber });
    await expect(engine.start()).rejects.toMatchObject({ failure: 'model-missing' });
  });

  it('says the microphone is unavailable when it cannot be opened', async () => {
    const capture: AudioCapture = {
      ...fakeCapture(),
      start: async () => {
        throw new Error('No microphone input is available');
      },
    };
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    await expect(engine.start()).rejects.toMatchObject({ failure: 'microphone-unavailable' });
  });

  it('says the microphone is unavailable when the capture breaks while listening', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    const ends: [string, string | undefined][] = [];
    engine.onEnd((reason, failure) => ends.push([reason, failure]));
    await engine.start();
    capture.endFromSystem('failed');
    await settle();
    expect(ends).toEqual([['failed', 'microphone-unavailable']]);
  });

  it('records the raw transcription and the audio received, for the diagnostics', async () => {
    const recorded: Record<string, unknown>[] = [];
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: fakeTranscriber(),
      record: (update) => recorded.push(update),
    });
    await engine.start();
    await capture.feed('voice', passEveryMs);
    expect(recorded).toContainEqual({ permission: 'granted' });
    expect(recorded).toContainEqual({ whisperLoaded: true });
    expect(recorded).toContainEqual({ lastTranscript: ` ${SURAH_112.slice(0, 3).join(' ')}` });
    expect(recorded.filter((update) => update.audioChunks === 1)).toHaveLength(
      passEveryMs / chunkMs,
    );
  });
});

describe('the audio check (D49)', () => {
  it('reads the audio of the latest reading again, held to each text, for a single phrase', async () => {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const readHeld = jest.fn(async (_samples: Int16Array, texts: readonly string[]) =>
      texts.map(() => ({ text: '', cost: 1, letters: 0, freeLetters: 0, abandoned: false })),
    );
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: { ...transcriber, readHeld },
    });
    expect(await engine.checkHeard!(['a'])).toBeNull();
    await engine.start();
    await capture.feed('voice', 1800);
    await capture.feed('silence', phraseEndSilenceMs + chunkMs);
    const check = await engine.checkHeard!(['a', 'b']);
    expect(check?.readings).toHaveLength(2);
    // The same audio as the latest reading, and that reading's text.
    const lastSamples = (transcriber.transcribe as jest.Mock).mock.calls.at(-1)![0] as Int16Array;
    expect(readHeld.mock.calls[0]![0]).toBe(lastSamples);
    expect(check?.freeText.trim()).toBe(SURAH_112.slice(0, 5).join(' '));
  });

  function heldEngine() {
    const capture = fakeCapture();
    const transcriber = fakeTranscriber();
    const readHeld = jest.fn(async (_samples: Int16Array, texts: readonly string[]) =>
      texts.map(() => ({ text: '', cost: 1, letters: 0, freeLetters: 0, abandoned: false })),
    );
    const engine = createWhisperSpeechEngine({
      capture,
      transcriber: { ...transcriber, readHeld },
    });
    /** Recites one phrase, then pauses: gives the audio of the phrase's last reading. */
    const phrase = async (voiceMs: number): Promise<Int16Array> => {
      await capture.feed('voice', voiceMs);
      await capture.feed('silence', phraseEndSilenceMs + chunkMs);
      const calls = (transcriber.transcribe as jest.Mock).mock.calls as [Int16Array][];
      return calls.at(-1)![0];
    };
    return { readHeld, engine, phrase };
  }

  it('reads the audio of every phrase of the listening, in order, with their texts', async () => {
    const { readHeld, engine, phrase } = heldEngine();
    await engine.start();
    // Two phrases, a pause between them (the reciter breathes between two verses).
    const first = await phrase(1800);
    const second = await phrase(1200);
    const check = await engine.checkHeard!(['a']);
    const held = readHeld.mock.calls[0]![0];
    expect(held.length).toBe(first.length + second.length);
    expect(held.subarray(0, first.length)).toEqual(first);
    expect(held.subarray(first.length)).toEqual(second);
    expect(check?.audio).toBe(held);
    // Each phrase's reading (one word per 400 ms of audio), one after the other.
    const words = (audio: Int16Array) => Math.min(6, Math.floor(audio.length / 6400));
    expect(check?.freeText.split(' ')).toHaveLength(words(first) + words(second));
  });

  it('keeps to the latest phrases that fit in one reading of Whisper', async () => {
    const { readHeld, engine, phrase } = heldEngine();
    await engine.start();
    const phrases: Int16Array[] = [];
    for (let i = 0; i < 5; i += 1) phrases.push(await phrase(5000));
    const maxSamples = (SPEECH_ENGINE_CONFIG.maxCheckMs * sampleRate) / 1000;
    expect(phrases.reduce((sum, audio) => sum + audio.length, 0)).toBeGreaterThan(maxSamples);
    await engine.checkHeard!(['a']);
    const held = readHeld.mock.calls[0]![0];
    const last = phrases.at(-1)!;
    expect(held.length).toBeLessThanOrEqual(maxSamples);
    expect(held.length).toBeGreaterThan(last.length);
    expect(held.subarray(held.length - last.length)).toEqual(last);
  });

  it('does not read the same audio again for the same texts: the last readings are given', async () => {
    const { readHeld, engine, phrase } = heldEngine();
    await engine.start();
    await phrase(1800);
    await phrase(1200);
    const first = await engine.checkHeard!(['a', 'b']);
    // The last check of a listening asks again for the passages just read (D63): same audio, same
    // texts, same readings, without a second native reading.
    const again = await engine.checkHeard!(['a', 'b']);
    expect(readHeld).toHaveBeenCalledTimes(1);
    expect(again?.readings).toEqual(first?.readings);
    expect(again?.freeText).toBe(first?.freeText);
    // Other texts, or the audio of a check named by `sameAudioAs`, are read.
    await engine.checkHeard!(['c']);
    expect(readHeld).toHaveBeenCalledTimes(2);
    // New audio is read, even for texts already read.
    await phrase(1200);
    await engine.checkHeard!(['a', 'b']);
    expect(readHeld).toHaveBeenCalledTimes(3);
  });

  it('reads again in a new listening', async () => {
    const { readHeld, engine, phrase } = heldEngine();
    await engine.start();
    await phrase(1800);
    await engine.checkHeard!(['a']);
    await engine.stop();
    await engine.start();
    await phrase(1800);
    await engine.checkHeard!(['a']);
    expect(readHeld).toHaveBeenCalledTimes(2);
  });

  it('gives null with a transcriber that cannot read held', async () => {
    const capture = fakeCapture();
    const engine = createWhisperSpeechEngine({ capture, transcriber: fakeTranscriber() });
    await engine.start();
    await capture.feed('voice', 1800);
    await capture.feed('silence', phraseEndSilenceMs + chunkMs);
    expect(await engine.checkHeard!(['a'])).toBeNull();
  });
});
