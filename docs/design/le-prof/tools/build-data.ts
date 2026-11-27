/**
 * Builds js/data.js for the mockup FROM THE APP'S OWN DATA AND RULES: the Uthmani and imla'i
 * text of assets/data, and src/domain/memorize (exercises, distractors, recital by heart).
 * Nothing in the mockup is typed by hand. Not a test: run it on purpose, from the repo root:
 *
 *   npx jest --testMatch '<rootDir>/docs/design/le-prof/tools/build-data.ts'
 */

import imlaei from '../../../../assets/data/verses/imlaei.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';
import structure from '../../../../assets/data/structure.json';
import {
  buildContinuationExercise,
  buildGapExercise,
  buildWhichVerseExercise,
  createSeededRandom,
  firstLetterShare,
  hearRecital,
  judgeSpokenContinuation,
  noteSilence,
  startRecital,
  summarizeRecital,
  type RecitalState,
  type SurahText,
} from '../../../../src/domain/memorize';
import { splitVerseWords } from '../../../../src/domain/quran';

// The two Node calls this script needs, typed here: the app's tsconfig has no Node types (this
// script runs under Jest, in Node, never in the app).
declare const __dirname: string;
declare function require(module: 'fs'): { writeFileSync(path: string, data: string): void };
declare function require(module: 'path'): { join(...parts: string[]): string };
const { writeFileSync } = require('fs');
const { join } = require('path');

const U = uthmani as unknown as Record<string, string[]>;
const I = imlaei as unknown as Record<string, string[]>;

it('builds js/data.js', () => {
  const fatiha: SurahText = { surah: 1, verses: U['1'] ?? [] };
  const words = fatiha.verses.map((v) => splitVerseWords(v));
  const heardWords = (I['1'] ?? []).map((v) => v.split(' '));
  const flat = words.flat();
  const heardFlat = heardWords.flat();
  if (heardFlat.length !== flat.length) throw new Error('imla’i and Uthmani counts differ');
  // Distractors "from elsewhere": the next surah's first verses (Al-Baqarah 1-5).
  const elsewhere = (U['2'] ?? []).slice(0, 5).flatMap((v) => splitVerseWords(v));
  const random = createSeededRandom(2026);
  const gaps = fatiha.verses.map((_, i) => buildGapExercise(fatiha, i + 1, random, elsewhere));
  const continuations = fatiha.verses
    .map((_, i) => buildContinuationExercise(fatiha, i + 1, random))
    .filter((e) => e !== null);
  const whichVerse = [2, 3, 4, 5, 6, 7].map((v) => buildWhichVerseExercise(fatiha, v, random));
  const c7 = continuations.find((c) => c.verse === 7);
  const spoken = c7 && {
    right: judgeSpokenContinuation(c7, heardWords[6]?.slice(c7.shown.length) ?? []),
    unsure: judgeSpokenContinuation(
      c7,
      heardWords[6]?.slice(c7.shown.length, c7.shown.length + 1).concat(['قال']) ?? [],
    ),
  };

  // The recital of the demo: what the reader says and when, run through the real rules.
  type Step = { at: number; hear?: string[]; silence?: number; note?: string };
  const steps: Step[] = [];
  let t = 900;
  const say = (index: number, gap = 560) => {
    steps.push({ at: t, hear: [heardFlat[index] ?? ''] });
    t += gap;
  };
  for (const w of ['أعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم']) {
    steps.push({ at: t, hear: [w], note: w === 'أعوذ' ? 'istiadha' : undefined });
    t += 380;
  }
  t += 700;
  const verseEnds = new Set([3, 7, 9, 12, 16, 19, 28]);
  const run = (from: number, to: number) => {
    for (let i = from; i <= to; i += 1) say(i, verseEnds.has(i) ? 1000 : 560);
  };
  run(0, 11);
  // Hesitation on ٱلدِّينِ: the first letter after 3 s, then it comes.
  const pause1 = t - 560;
  steps.push({ at: pause1 + 3000, silence: 3000, note: 'hint1' });
  t = pause1 + 4300;
  run(12, 18);
  // A long hesitation on ٱلۡمُسۡتَقِيمَ: the first letter, then the whole word, faintly.
  const pause2 = t - 560;
  steps.push({ at: pause2 + 3000, silence: 3000, note: 'hint1' });
  steps.push({ at: pause2 + 7000, silence: 7000, note: 'hint2' });
  t = pause2 + 7700;
  run(19, 21);
  // The reader skips أَنۡعَمۡتَ عَلَيۡهِمۡ: two clearly wrong words at that place, then red.
  steps.push({ at: t, hear: [heardFlat[24] ?? ''], note: 'wrong1' });
  t += 560;
  steps.push({ at: t, hear: [heardFlat[25] ?? ''], note: 'wrong2' });
  t += 1500;
  run(22, 28);

  let state: RecitalState = startRecital(flat);
  const frames = steps.map((step) => {
    state = step.hear ? hearRecital(state, step.hear) : noteSilence(state, step.silence ?? 0);
    return {
      at: step.at,
      heard: step.hear ?? null,
      note: step.note ?? null,
      marks: state.marks,
      next: state.next,
      hint: state.hint,
      cue: state.cue,
    };
  });
  const summary = summarizeRecital(state);
  const juzAmma = (
    structure.surahs as {
      surah: number;
      nameArabic: string;
      nameTransliterated: string;
      verseCount: number;
    }[]
  ).filter((s) => [1, 103, 108, 112, 113, 114, 110, 107, 97, 67].includes(s.surah));

  const data = {
    source: 'assets/data/verses (uthmani, imlaei) + src/domain/memorize, seed 2026',
    words,
    heardWords,
    gaps,
    continuations,
    whichVerse,
    spoken,
    recital: { frames, summary, end: t },
    shares: flat.map((w) => firstLetterShare(w)),
    surahs: juzAmma,
  };
  writeFileSync(
    join(__dirname, '..', 'js', 'data.js'),
    `/* Generated by tools/build-data.ts: do not edit. */\nwindow.PROF_DATA = ${JSON.stringify(data)};\n`,
  );
});
