import type { SpeechActivity, SpeechEndReason, SpeechEngine } from '@/domain/listening';
import { createQuranWordBook } from '@/domain/recognition';
import quranWords from '../../../../assets/recognition/quran-words.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';

import { describeFollowResult, runFollowProof } from '../follow-proof-run';
import { proofClipOf } from '../voice-proof-run';

const QURAN = uthmani as unknown as Readonly<Record<string, readonly string[]>>;
const CLIP = proofClipOf('faraj-2__83-1-3.wav', '/d/faraj-2__83-1-3.wav')!;

/** An engine that tells each step at its time on the given clock, then ends. */
function scriptedEngine(
  clock: { now: number },
  steps: readonly { at: number; words?: string[]; activity?: Partial<SpeechActivity> }[],
  onReading: (ms: number) => void,
): SpeechEngine {
  const words: ((w: readonly string[]) => void)[] = [];
  const activities: ((a: SpeechActivity) => void)[] = [];
  const ends: ((r: SpeechEndReason) => void)[] = [];
  return {
    getMicrophonePermission: async () => 'granted',
    requestMicrophonePermission: async () => 'granted',
    async start() {
      setTimeout(() => {
        for (const step of steps) {
          clock.now = step.at;
          if (step.words !== undefined) {
            onReading(400);
            for (const l of words) l(step.words);
          }
          if (step.activity !== undefined) {
            for (const l of activities)
              l({ voice: false, transcribing: false, partial: [], ...step.activity });
          }
        }
        for (const l of ends) l('finished');
      }, 0);
    },
    async stop() {},
    onLevel: () => () => undefined,
    onWords: (l) => {
      words.push(l);
      return () => undefined;
    },
    onActivity: (l) => {
      activities.push(l);
      return () => undefined;
    },
    onEnd: (l) => {
      ends.push(l);
      return () => undefined;
    },
  };
}

describe('the follow proof (D70)', () => {
  const isQuranWord = createQuranWordBook(quranWords as string[]);
  const text = (ref: { surah: number; verse: number }) =>
    QURAN[String(ref.surah)]?.[ref.verse - 1] ?? '';

  it('follows a clip through the reader and Le prof, counts false reds and the lag', async () => {
    const clock = { now: 0 };
    const lines: string[] = [];
    const [result] = await runFollowProof({
      clips: [CLIP],
      createEngine: (_, onReading) =>
        scriptedEngine(
          clock,
          [
            { at: 1000, activity: { voice: true, partial: ['وَيْلٌ', 'لِلْمُطَفِّفِينَ'] } },
            { at: 2000, words: ['وَيْلٌ', 'لِلْمُطَفِّفِينَ', 'الَّذِينَ', 'إِذَا', 'اكْتَالُوا'] },
            { at: 4000, words: ['عَلَى', 'النَّاسِ', 'يَسْتَوْفُونَ', 'وَإِذَا', 'كَالُوهُمْ'] },
            // A word the engine made up from « أَو وَّزَنُوهُمۡ »: never red.
            { at: 6000, words: ['مَوْوَزَانٌ', 'يُخْسِرُونَ'] },
            { at: 6100, activity: { voice: false, partial: [] } },
          ],
          onReading,
        ),
      uthmaniTextOf: text,
      verseCount: (surah) => QURAN[String(surah)]!.length,
      isQuranWord,
      now: () => clock.now,
      log: (line) => lines.push(line),
      tickMs: 50,
      wordEnds: { 'faraj-2': Array.from({ length: 13 }, (_, i) => 0.5 + i * 0.4) },
    });
    expect(result!.words).toBe(13);
    expect(result!.readerFollowed).toBe(13);
    expect(result!.readerFalseReds).toEqual([]);
    expect(result!.profFalseReds).toEqual([]);
    expect(result!.lagsS[0]).toBeCloseTo(1 - 0.5);
    expect(result!.readingsMs).toEqual([400, 400, 400]);
    expect(lines[0]).toBe('voice-proof: follow start, 1 clips');
    expect(lines[1]).toContain('reader followed 13/13, false red 0');
    expect(lines.at(-1)).toMatch(/^voice-proof: follow DONE reader followed 13\/13, false red 0/);
  });

  it('after the recitation, lets the engine finish: its last reading still counts (D72)', async () => {
    const clock = { now: 0 };
    const words: ((w: readonly string[]) => void)[] = [];
    const ends: ((r: SpeechEndReason) => void)[] = [];
    const stop = jest.fn(async () => undefined);
    const engine: SpeechEngine = {
      getMicrophonePermission: async () => 'granted',
      requestMicrophonePermission: async () => 'granted',
      async start() {
        setTimeout(() => {
          clock.now = 2000;
          for (const l of words) l(['وَيْلٌ', 'لِلْمُطَفِّفِينَ', 'الَّذِينَ', 'إِذَا', 'اكْتَالُوا']);
          // The recording is over; the last phrase is still being read.
          clock.now = 60_000;
        }, 0);
      },
      stop,
      finish() {
        setTimeout(() => {
          for (const l of words) {
            l(['عَلَى', 'النَّاسِ', 'يَسْتَوْفُونَ', 'وَإِذَا', 'كَالُوهُمْ', 'أَوْ', 'وَزَنُوهُمْ', 'يُخْسِرُونَ']);
          }
          for (const l of ends) l('finished');
        }, 0);
      },
      onLevel: () => () => undefined,
      onWords: (l) => {
        words.push(l);
        return () => undefined;
      },
      onEnd: (l) => {
        ends.push(l);
        return () => undefined;
      },
    };
    const [result] = await runFollowProof({
      clips: [CLIP],
      createEngine: () => engine,
      uthmaniTextOf: text,
      verseCount: (surah) => QURAN[String(surah)]!.length,
      isQuranWord,
      now: () => clock.now,
      log: () => undefined,
      tickMs: 10,
    });
    expect(result!.readerFollowed).toBe(13);
    expect(result!.ending).toBe('finished');
  });

  it('says so when there is no engine', async () => {
    const lines: string[] = [];
    const [result] = await runFollowProof({
      clips: [CLIP],
      createEngine: () => null,
      uthmaniTextOf: text,
      verseCount: () => 36,
      isQuranWord,
      now: () => 0,
      log: (line) => lines.push(line),
    });
    expect(describeFollowResult(result!)).toContain('| no engine');
  });
});
