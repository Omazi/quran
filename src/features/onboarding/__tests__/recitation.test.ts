import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';

import { STORY_MOTION } from '../config';
import {
  buildRecitation,
  currentWord,
  pageLines,
  highlightBox,
  readPillLook,
  recitedLines,
  rereadAmount,
  shakeOffset,
  stillMoment,
  surahWords,
  turnsRed,
  wordLook,
  paperWordLook,
} from '../recitation';
import { stageLayout } from '../stage-layout';

let page: MushafPage;

beforeAll(async () => {
  page = await quranRepository.getPage(1);
});

describe('Al-Fatiha, from page 1 of the data (never typed by hand)', () => {
  it('has the 29 words of the surah, exactly as the data writes them', async () => {
    const words = surahWords(page);
    expect(words).toHaveLength(29);
    const verses = await quranRepository.getSurahVerses(1);
    expect(words.map((word) => word.text).join(' ')).toBe(
      verses.map((verse) => verse.text).join(' '),
    );
  });

  it('recites one verse a line under the garden, the long seventh cut after its fourth word', () => {
    const lines = recitedLines(page);
    expect(
      lines.map((line) => [line.verse, line.words.length, line.start, line.endsVerse]),
    ).toEqual([
      [1, 4, 0, true],
      [2, 4, 4, true],
      [3, 2, 8, true],
      [4, 3, 10, true],
      [5, 4, 13, true],
      [6, 3, 17, true],
      [7, 4, 20, false],
      [7, 5, 24, true],
    ]);
  });

  it('sets the voice page as the mushaf prints page 1, words numbered in reading order', () => {
    const lines = pageLines(page);
    expect(lines).toHaveLength(7);
    expect(lines.flatMap((line) => line.words.map((word) => word.index))).toEqual(
      Array.from({ length: 29 }, (_, index) => index),
    );
    expect(lines.flatMap((line) => line.verseEnds.map((end) => end.verse))).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
  });
});

describe('the demonstration of the voice page', () => {
  it('lights a word every 300 ms plus 26 ms per pair of letters, from 0.5 s', () => {
    const recitation = buildRecitation(page);
    expect(recitation.wordStarts[0]).toBe(STORY_MOTION.recitationStartMs);
    const first = surahWords(page)[0]?.text ?? '';
    expect(recitation.wordEnds[0]).toBe(500 + 300 + (Array.from(first).length / 2) * 26);
  });

  it('reads نستعين wrong once: red for 1.5 s with "Relis ce mot", then read again', () => {
    const recitation = buildRecitation(page);
    expect(surahWords(page)[recitation.reread]?.verseKey).toBe('1:5');
    expect(recitation.fixedAt - recitation.rereadAt).toBe(STORY_MOTION.rereadHoldMs);
    const during = recitation.rereadAt + 600;
    expect(wordLook(recitation, recitation.reread, during).red).toBe(1);
    expect(rereadAmount(recitation, during)).toBe(1);
    expect(wordLook(recitation, recitation.reread, recitation.fixedEnd + 400)).toEqual({
      ink: 1,
      gold: 0,
      red: 0,
    });
    // The words before it are read, the words after it still faint.
    expect(wordLook(recitation, 0, during).ink).toBe(1);
    expect(wordLook(recitation, 28, during).ink).toBeCloseTo(0.3);
  });

  it('shows each word gold while the voice is on it, then in ink', () => {
    const recitation = buildRecitation(page);
    const start = recitation.wordStarts[3] ?? 0;
    expect(wordLook(recitation, 3, start + 300).gold).toBe(1);
    expect(currentWord(recitation, start + 10)).toBe(3);
    expect(wordLook(recitation, 3, (recitation.wordEnds[3] ?? 0) + 300).gold).toBe(0);
  });

  it('on paper, as the reader: words to come in full ink, the word heard in ink on its light, words said in green (D98)', () => {
    const recitation = buildRecitation(page);
    const start = recitation.wordStarts[3] ?? 0;
    const end = recitation.wordEnds[3] ?? 0;
    // To come: the ink, whole.
    expect(paperWordLook(wordLook(recitation, 3, 0))).toEqual({ ink: 1, said: 0, red: 0 });
    // Heard now: still the ink (the light under it is the pill).
    expect(paperWordLook(wordLook(recitation, 3, start + 300))).toEqual({
      ink: 1,
      said: 0,
      red: 0,
    });
    // Said: green.
    expect(paperWordLook(wordLook(recitation, 3, end + 300))).toEqual({ ink: 0, said: 1, red: 0 });
    // The word to read again is red only, then said.
    const during = recitation.rereadAt + 600;
    expect(paperWordLook(wordLook(recitation, recitation.reread, during))).toEqual({
      ink: 0,
      said: 0,
      red: 1,
    });
    expect(
      paperWordLook(wordLook(recitation, recitation.reread, recitation.fixedEnd + 400)),
    ).toEqual({ ink: 0, said: 1, red: 0 });
  });

  it('moves the gold pill from word to word and lets it go at a verse mark', () => {
    const recitation = buildRecitation(page);
    const boxes = Array.from({ length: 29 }, (_, index) => ({
      x: index * 10,
      y: 0,
      width: 8,
      height: 30,
    }));
    const atSecond = readPillLook(
      recitation,
      boxes,
      (recitation.wordStarts[1] ?? 0) + STORY_MOTION.pillSlideMs,
    );
    expect(atSecond).toMatchObject({ box: { x: 10 }, opacity: 1 });
    // The breath after the first verse: the pill fades where the verse ended.
    const breath = (recitation.wordEnds[3] ?? 0) + STORY_MOTION.verseBreathMs - 1;
    expect(readPillLook(recitation, boxes, breath).box.x).toBe(30);
  });

  it('fits the highlight to the measured word: its width plus the padding, 1.45 em high, centred', () => {
    const word = { x: 100, y: 40, width: 64, height: 38 };
    expect(highlightBox(word, 6, 29)).toEqual({ x: 94, y: 44.5, width: 76, height: 29 });
  });

  it('glides from word to word in 180 ms with the strong ease-out (MOTION-SPEC.md §4)', () => {
    expect(STORY_MOTION.pillSlideMs).toBe(180);
    const recitation = buildRecitation(page);
    const boxes = Array.from({ length: 29 }, (_, index) => ({
      x: 300 - index * 40,
      y: 0,
      width: 30 + index,
      height: 30,
    }));
    const start = recitation.wordStarts[1] ?? 0;
    const half = readPillLook(recitation, boxes, start + 90).box;
    // Past the middle of the way at half the time (ease-out), between the two words.
    expect(half.x).toBeLessThan(300 - 20);
    expect(half.x).toBeGreaterThan(300 - 40);
    const done = readPillLook(recitation, boxes, start + 180).box;
    expect(done).toEqual(boxes[1]);
  });

  it('does not slide across the page when the next word is on the next line (RTL break)', () => {
    const recitation = buildRecitation(page);
    // Word 1 ends its line at the left; word 2 starts the next line at the right.
    const boxes = Array.from({ length: 29 }, (_, index) => ({
      x: index === 2 ? 300 : 20,
      y: index >= 2 ? 50 : 0,
      width: 40,
      height: 30,
    }));
    const start = recitation.wordStarts[2] ?? 0;
    // From the first frame, on the new line, on the new word: never a diagonal across the text.
    expect(readPillLook(recitation, boxes, start + 1).box).toEqual(boxes[2]);
  });

  it('stops on the word to read again with reduce motion, the words before it read', () => {
    const recitation = buildRecitation(page);
    const still = stillMoment(recitation);
    expect(wordLook(recitation, recitation.reread, still).red).toBe(1);
    expect(wordLook(recitation, recitation.reread - 1, still).ink).toBe(1);
  });

  it('shakes the wrong word 0, −3, 3, −2, 1, 0 points over 360 ms as it turns red', () => {
    const recitation = buildRecitation(page);
    const at = recitation.rereadAt;
    expect(shakeOffset(recitation, at - 10)).toBe(0);
    expect(shakeOffset(recitation, at + 72)).toBeCloseTo(-3);
    expect(shakeOffset(recitation, at + 144)).toBeCloseTo(3);
    expect(shakeOffset(recitation, at + 216)).toBeCloseTo(-2);
    expect(shakeOffset(recitation, at + 288)).toBeCloseTo(1);
    expect(shakeOffset(recitation, at + 360)).toBe(0);
    for (let t = at; t < at + 360; t += 7) {
      expect(Math.abs(shakeOffset(recitation, t))).toBeLessThanOrEqual(3);
    }
    expect(turnsRed(recitation, at - 1, at)).toBe(true);
    expect(turnsRed(recitation, at, at + 16)).toBe(false);
  });

  it('loops after a rest', () => {
    const recitation = buildRecitation(page);
    expect(recitation.duration).toBe(
      (recitation.wordEnds[28] ?? 0) + STORY_MOTION.verseBreathMs + STORY_MOTION.recitationRestMs,
    );
  });
});

describe('the stage’s layout', () => {
  it('places the stage as the prototype does on a 390 × 844 screen', () => {
    const layout = stageLayout({ width: 390, height: 844, top: 47, bottom: 34 });
    // The prototype's slot is 288.4 points tall from 47 + 13 %; the garden in it is narrower so that
    // its island keeps 16 points from each edge (« l'île entière », D75), centred in the slot…
    const islandWidth = 390 - 2 * 16;
    expect(layout.garden.width).toBeCloseTo(islandWidth / (1 - 32 / 1170), 3);
    expect(layout.gardenSlotTop + layout.garden.height / 2).toBeCloseTo(
      47 + 844 * 0.13 + 288.4 / 2,
      0,
    );
    // … then down towards the words, 40 points above them (D110, audit A to Z 4).
    expect(layout.copyTop - layout.garden.top - layout.garden.height).toBeCloseTo(40, 6);
    // The words sit 40 points under the thread, or 246 points above the bottom, whichever is lower.
    expect(layout.copyTop).toBeCloseTo(Math.max(layout.waveY + 40, 844 - 246 - 34));
    expect(layout.waveY).toBeGreaterThan(layout.verseTop);
    // Amiri Quran (D53): the prototype's 24 points of the old font read as 22.
    expect(layout.pageTextSize).toBe(22);
    expect(() => stageLayout({ width: 0, height: 844, top: 0, bottom: 0 })).toThrow(RangeError);
  });
});
