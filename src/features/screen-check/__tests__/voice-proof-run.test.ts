import type { HeldReading, SpeechEngine, SpeechEndReason } from '@/domain/listening';
import { createVerseIndex } from '@/domain/recognition';
import { loadUthmaniCorpus } from '@/domain/recognition/test-support/corpus';

import { describeResult, proofClipOf, runVoiceProof, type ProofClip } from '../voice-proof-run';

describe('proofClipOf', () => {
  it('reads the passage a clip holds from its name', () => {
    expect(proofClipOf('faraj-2__83-1-3.wav', 'file:///d/faraj-2__83-1-3.wav')).toEqual({
      name: 'faraj-2__83-1-3.wav',
      path: 'file:///d/faraj-2__83-1-3.wav',
      surah: 83,
      firstVerse: 1,
      lastVerse: 3,
    });
  });

  it('ignores any other file', () => {
    expect(proofClipOf('notes.txt', '/x')).toBeNull();
    expect(proofClipOf('a__83-1-3.mp3', '/x')).toBeNull();
    expect(proofClipOf('a__115-1-3.wav', '/x')).toBeNull();
    expect(proofClipOf('a__83-3-1.wav', '/x')).toBeNull();
    expect(proofClipOf('../a__83-1-3.wav', '/x')).toBeNull();
  });
});

/** An engine that gives `words` in batches, then ends. */
function scriptedEngine(
  batches: readonly string[][],
  onReading: (ms: number) => void,
  checkHeard?: SpeechEngine['checkHeard'],
): SpeechEngine {
  const wordListeners: ((words: readonly string[]) => void)[] = [];
  const endListeners: ((reason: SpeechEndReason) => void)[] = [];
  let stopped = false;
  return {
    getMicrophonePermission: async () => 'granted',
    requestMicrophonePermission: async () => 'granted',
    async start() {
      setTimeout(() => {
        for (const batch of batches) {
          if (stopped) return;
          onReading(300);
          for (const listener of wordListeners) listener(batch);
        }
        if (!stopped) for (const listener of endListeners) listener('finished');
      }, 0);
    },
    async stop() {
      stopped = true;
    },
    onLevel: () => () => undefined,
    onWords: (listener) => {
      wordListeners.push(listener);
      return () => undefined;
    },
    onEnd: (listener) => {
      endListeners.push(listener);
      return () => undefined;
    },
    ...(checkHeard === undefined ? {} : { checkHeard }),
  };
}

describe('runVoiceProof', () => {
  const index = createVerseIndex([
    { surah: 112, verse: 1, text: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ' },
    { surah: 112, verse: 2, text: 'ٱللَّهُ ٱلصَّمَدُ' },
    { surah: 112, verse: 3, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ' },
    { surah: 112, verse: 4, text: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ' },
    { surah: 113, verse: 1, text: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ' },
    { surah: 113, verse: 2, text: 'مِن شَرِّ مَا خَلَقَ' },
  ]);
  const clip = (name: string): ProofClip => proofClipOf(name, `/d/${name}`)!;

  it('writes one line per clip, the passage found, and DONE with the count', async () => {
    const lines: string[] = [];
    let clock = 0;
    const results = await runVoiceProof({
      clips: [clip('a__112-1-4.wav'), clip('b__113-1-2.wav')],
      loadIndex: async () => index,
      createEngine: (c, onReading) =>
        c.surah === 112
          ? scriptedEngine(
              [
                ['قل', 'هو'],
                ['الله', 'احد', 'الله', 'الصمد'],
              ],
              onReading,
            )
          : scriptedEngine([['ما']], onReading),
      now: () => (clock += 1000),
      log: (line) => lines.push(line),
    });
    expect(results[0]?.found?.start).toMatchObject({ surah: 112, verse: 1 });
    expect(lines[0]).toBe('voice-proof: start, 2 clips');
    expect(lines[1]).toMatch(/a__112-1-4\.wav expected 112:1-4 \| found 112:1-112:/);
    expect(lines[1]).toMatch(/2 readings, median 300 ms/);
    expect(lines[1]).toMatch(/\| OK$/);
    expect(lines[2]).toMatch(
      /b__113-1-2\.wav .*nothing found \(1 words heard\).*finished \| MISS$/,
    );
    expect(lines[3]).toBe('voice-proof: DONE right 1/2, wrong 0');
  });

  it('first times one reading of fixed audio: the speed of this Mac, to compare runs (D63)', async () => {
    const lines: string[] = [];
    const yardstick = jest.fn(async () => 2345.6);
    await runVoiceProof({
      clips: [clip('b__113-1-2.wav')],
      loadIndex: async () => index,
      createEngine: (_c, onReading) => scriptedEngine([['ما']], onReading),
      yardstick,
      now: () => 0,
      log: (line) => lines.push(line),
    });
    expect(yardstick).toHaveBeenCalledTimes(1);
    expect(lines[1]).toBe(
      'voice-proof: yardstick, one reading of 5 s of silence took 2346 ms on this Mac ' +
        '(two runs compare by their readings divided by it)',
    );
    expect(lines[2]).toMatch(/^voice-proof: b__113-1-2\.wav /);
  });

  it('says so when the yardstick could not be read, and goes on', async () => {
    const lines: string[] = [];
    await runVoiceProof({
      clips: [clip('b__113-1-2.wav')],
      loadIndex: async () => index,
      createEngine: (_c, onReading) => scriptedEngine([['ما']], onReading),
      yardstick: async () => {
        throw new Error('no model');
      },
      now: () => 0,
      log: (line) => lines.push(line),
    });
    expect(lines[1]).toBe('voice-proof: yardstick failed: no model');
    expect(lines.at(-1)).toBe('voice-proof: DONE right 0/1, wrong 0');
  });

  it('runs the audio check when the words alone name nothing, and says so', async () => {
    const lines: string[] = [];
    const texts = {
      text: ({ surah, verse }: { surah: number; verse: number }) =>
        surah === 112
          ? ['قل هو الله أحد', 'الله الصمد', 'لم يلد ولم يولد', 'ولم يكن له كفوا أحد'][verse - 1]
          : 'قل أعوذ برب الفلق',
      verseCount: (surah: number) => (surah === 112 ? 4 : 2),
    };
    let onHeld: (ms: number) => void = () => undefined;
    // Held to 112, the audio costs little; held to anything else, a lot.
    const checkHeard = jest.fn(async (held: readonly string[]) => {
      onHeld(900);
      return {
        freeText: 'قالوا هو الله',
        audio: null,
        readings: held.map((text) =>
          /^112 1 /m.test(text)
            ? {
                text: 'قُلْ هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ',
                cost: 2,
                letters: 20,
                freeLetters: 0,
                abandoned: false,
              }
            : { text: 'قُلْ', cost: 90, letters: 2, freeLetters: 0, abandoned: false },
        ),
      };
    });
    const results = await runVoiceProof({
      clips: [clip('a__112-1-4.wav')],
      loadIndex: async () => index,
      loadHeldTexts: async () => texts,
      createEngine: (_c, onReading, onHeldReading) => {
        onHeld = onHeldReading;
        return scriptedEngine([['قالوا', 'هو', 'الله']], onReading, checkHeard);
      },
      now: () => 0,
      log: (line) => lines.push(line),
    });
    expect(checkHeard).toHaveBeenCalled();
    expect(results[0]?.byCheck).toBe(true);
    expect(lines[1]).toMatch(/1 audio checks, max 900 ms, answer by the check/);
    expect(lines[1]).toMatch(/\| OK$/);
  });

  it('says WRONG when another passage is announced', () => {
    const line = describeResult({
      clip: clip('c__113-1-2.wav'),
      found: {
        start: { surah: 112, verse: 1, word: 0 },
        end: { surah: 112, verse: 2, word: 1 },
      } as never,
      foundAtMs: 2500,
      words: 5,
      readingsMs: [],
      ending: 'stopped at the answer',
    });
    expect(line).toMatch(/found 112:1-112:2 at 2\.5 s after 5 words \| no reading .*\| WRONG$/);
  });
});

/**
 * The iOS check's voice proof on main aac622a (D73): faraj-15, an ordinary reader the model does
 * not understand, on the CI's slow Mac (3 s a reading): after two readings, 5 misheard words; the
 * search proposes one passage; the audio check, held to it alone, named it: WRONG. The CI's texts
 * cannot be read back here (its simulator computes otherwise); these are this computer's, for the
 * same clip at 6.0 s (tools/voice-bench/proof-slow.test.ts), with one change: the reading held to
 * 52:14-16 cost 30 here, just over the allowance (24); it is given 22, as the CI's reading of
 * 39:70 had to be, under it.
 */
const uthmani = loadUthmaniCorpus();
const describeWithCorpus = uthmani === null ? describe.skip : describe;
describeWithCorpus('runVoiceProof, faraj-15 on the CI (D73)', () => {
  const fs = jest.requireActual<{ readFileSync(path: string, encoding: 'utf8'): string }>('fs');
  const imlaei = JSON.parse(fs.readFileSync('assets/data/verses/imlaei.json', 'utf8')) as Record<
    string,
    string[]
  >;
  const texts = {
    text: ({ surah, verse }: { surah: number; verse: number }) =>
      imlaei[String(surah)]?.[verse - 1],
    verseCount: (surah: number) => imlaei[String(surah)]?.length ?? 0,
  };
  const FREE = 'أَمْ لَا يَفْنَهُمْ خَلَقَّهُمْ لَكَ مَا يَفْتَنَا';
  const HEARD = ['أَمْ', 'لَا', 'يَفْنَهُمْ', 'خَلَقَّهُمْ', 'لَكَ'];
  const held = (text: string, cost: number, letters: number, abandoned = false): HeldReading => ({
    text,
    cost,
    letters,
    freeLetters: 0,
    abandoned,
  });
  /** What each passage held to the audio gives (first verse line of its text). */
  const readingOf = (text: string): HeldReading => {
    // 52:15, "أم أنتم لا تبصرون": the wrong passage, 14 letters.
    if (/^52 14 /m.test(text)) return held('أَمْ أَنَتَمَ لَا تَبْصَرُونَ', 22, 14);
    // The whole Quran (the last check's second chance) follows the same words.
    if (/^1 1 /m.test(text) && /^114 /m.test(text)) {
      return held('أَمْ أَنَتَمَ لَا تَبْصَرُونَ', 22, 14);
    }
    return held('أَلَا', 120, 3, true);
  };

  it('never announces the passage a few misheard words proposed alone', async () => {
    const index = createVerseIndex(uthmani!);
    const lines: string[] = [];
    const checkHeard = jest.fn(async (heldTexts: readonly string[]) => ({
      freeText: FREE,
      audio: null,
      readings: heldTexts.map(readingOf),
    }));
    const results = await runVoiceProof({
      clips: [proofClipOf('faraj-15__83-1-3.wav', '/d/faraj-15__83-1-3.wav')!],
      loadIndex: async () => index,
      loadHeldTexts: async () => texts,
      // Two readings of 3 s: nothing sure after the first, the 5 words after the second.
      createEngine: (_c, onReading) =>
        scriptedEngine([[], HEARD], () => onReading(3000), checkHeard),
      now: () => 0,
      log: (line) => lines.push(line),
    });
    expect(checkHeard).toHaveBeenCalled();
    expect(results[0]?.found).toBeNull();
    expect(lines[1]).toMatch(/\| MISS$/);
  });
});
