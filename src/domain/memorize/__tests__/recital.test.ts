import quranWords from '../../../../assets/recognition/quran-words.json';
import { createQuranWordBook, normalizeArabic } from '../../recognition';
import { MEMORIZE_CONFIG } from '../config';
import {
  firstLetterShare,
  hearRecital,
  noteSilence,
  previewRecital,
  recitalSilence,
  startRecital,
  summarizeRecital,
  type RecitalState,
} from '../recital';
import { surahWords, verseWords } from '../test-support/surahs';

/** Al-Fatiha as the data writes it: 29 words, the basmala first. */
const WORDS = surahWords(1);

/** A word as a speech engine writes it: plain spelling, no vowels. */
function said(index: number): string {
  return normalizeArabic(WORDS[index] ?? '').join(' ');
}

/** Words clearly other than any word of Al-Fatiha, as an engine writes them. */
const WRONG = ['الناس', 'الوسواس', 'الخناس'];

function recite(state: RecitalState, ...indexes: number[]): RecitalState {
  return hearRecital(state, indexes.map(said));
}

const { firstLetterAfterMs, wholeWordAfterMs, mistakeAfterSilenceMs } = MEMORIZE_CONFIG;

describe('a recital by heart: the page starts blank', () => {
  it('hides every word, waits for the first one, with no hint', () => {
    const state = startRecital(WORDS);
    expect(state.marks.every((mark) => mark === 'hidden')).toBe(true);
    expect(state.next).toBe(0);
    expect(state.hint).toBe(0);
    expect(state.cue).toBe('none');
  });

  it('throws for an empty surah', () => {
    expect(() => startRecital([])).toThrow(RangeError);
  });
});

describe('a word recited appears', () => {
  it('in ink, and the next word is awaited', () => {
    const state = recite(startRecital(WORDS), 0);
    expect(state.marks[0]).toBe('recited');
    expect(state.next).toBe(1);
    expect(state.cue).toBe('reveal');
  });

  it('the whole surah recited: finished, every word in ink', () => {
    const state = recite(startRecital(WORDS), ...WORDS.map((_, index) => index));
    expect(state.cue).toBe('finished');
    expect(state.marks.every((mark) => mark === 'recited')).toBe(true);
    expect(summarizeRecital(state)).toMatchObject({ reachedEnd: true, score: 1, held: true });
  });

  it('ignores the isti’adha said before the first word', () => {
    const state = hearRecital(startRecital(WORDS), ['أعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم']);
    expect(state.marks.every((mark) => mark === 'hidden')).toBe(true);
    expect(recite(state, 0).marks[0]).toBe('recited');
  });

  it('ignores anything heard once the last word is recited', () => {
    const done = recite(startRecital(WORDS), ...WORDS.map((_, index) => index));
    expect(hearRecital(done, WRONG).marks).toEqual(done.marks);
  });
});

describe('a wrong word: red only when sure', () => {
  const afterThree = recite(startRecital(WORDS), 0, 1, 2);

  it('one clearly wrong word alone shows nothing yet: the engine may have misheard', () => {
    const state = hearRecital(afterThree, [WRONG[0] ?? '']);
    expect(state.marks[3]).toBe('hidden');
    expect(state.cue).toBe('none');
  });

  it('a wrong word put right at once is a slip the reader fixed: no mistake', () => {
    const state = recite(hearRecital(afterThree, [WRONG[0] ?? '']), 3);
    expect(state.marks[3]).toBe('recited');
    expect(summarizeRecital(state).toReview).toEqual([]);
  });

  it('two clearly wrong words in a row: the right word appears in red, and the recital goes on', () => {
    const state = hearRecital(afterThree, WRONG.slice(0, 2));
    expect(state.marks[3]).toBe('red');
    expect(state.next).toBe(4);
    expect(state.cue).toBe('mistake');
  });

  it('after a red word, the next words appear as they are recited', () => {
    const state = recite(hearRecital(afterThree, WRONG.slice(0, 2)), 4, 5);
    expect(state.marks.slice(3, 6)).toEqual(['red', 'recited', 'recited']);
    expect(state.next).toBe(6);
  });

  it('a wrong word, then the reader stops: the right word appears in red', () => {
    const wrong = hearRecital(afterThree, [WRONG[0] ?? '']);
    expect(noteSilence(wrong, mistakeAfterSilenceMs - 1).marks[3]).toBe('hidden');
    const state = noteSilence(wrong, mistakeAfterSilenceMs);
    expect(state.marks[3]).toBe('red');
    expect(state.next).toBe(4);
    expect(state.cue).toBe('mistake');
  });

  it('the red word said again clears to ink, counted as corrected and kept for review', () => {
    const red = hearRecital(afterThree, WRONG.slice(0, 2));
    const state = recite(red, 3);
    expect(state.marks[3]).toBe('corrected');
    expect(state.next).toBe(4);
    expect(state.cue).toBe('corrected');
    const summary = summarizeRecital(recite(state, ...WORDS.map((_, index) => index).slice(4)));
    expect(summary.corrected).toBe(1);
    expect(summary.toReview).toEqual([3]);
    expect(summary.score).toBeCloseTo(28 / 29);
  });

  it('a red word gives one mistake cue, not one per wrong word after it', () => {
    const red = hearRecital(afterThree, WRONG.slice(0, 2));
    expect(hearRecital(red, [WRONG[2] ?? '']).cue).toBe('none');
  });

  it('a word close to the right one is never red, even heard again and again', () => {
    // Only the beginning of ٱلۡمُسۡتَقِيمَ (word 19): not heard in full, not misread.
    let state = recite(startRecital(WORDS), ...WORDS.map((_, index) => index).slice(0, 19));
    state = hearRecital(state, ['المس', 'المس', 'المس']);
    state = noteSilence(state, mistakeAfterSilenceMs * 2);
    expect(state.marks[19]).not.toBe('red');
  });

  it('taking a run at the verse again is never wrong', () => {
    let state = recite(startRecital(WORDS), 0, 1, 2, 3, 4, 5, 6);
    state = recite(state, 4, 5);
    expect(state.marks.includes('red')).toBe(false);
    expect(recite(state, 7).marks[7]).toBe('recited');
  });
});

describe('words passed over', () => {
  const afterThree = recite(startRecital(WORDS), 0, 1, 2);

  it('one word heard further on is not enough to move', () => {
    const state = recite(afterThree, 4);
    expect(state.next).toBe(3);
    expect(state.marks[4]).toBe('hidden');
  });

  it('two words heard further on, in order: the word between shows as unheard, not red', () => {
    const state = recite(afterThree, 4, 5);
    expect(state.marks.slice(3, 6)).toEqual(['unheard', 'recited', 'recited']);
    expect(state.next).toBe(6);
    expect(summarizeRecital(state).toReview).toEqual([]);
  });

  it('a clearly wrong word said in its place, then the next two words: red, behind the reader', () => {
    const state = recite(hearRecital(afterThree, [WRONG[0] ?? '']), 4, 5);
    expect(state.marks.slice(3, 6)).toEqual(['red', 'recited', 'recited']);
    expect(state.cue).toBe('mistake');
  });

  it('a red word behind the reader, recited again, clears to ink', () => {
    const red = recite(hearRecital(afterThree, [WRONG[0] ?? '']), 4, 5);
    const state = recite(red, 3);
    expect(state.marks[3]).toBe('corrected');
    expect(state.next).toBe(6);
  });
});

describe('hesitation hints', () => {
  const waiting = recite(startRecital(WORDS), 0, 1);

  it('nothing before the first-letter delay', () => {
    expect(noteSilence(waiting, firstLetterAfterMs - 1).hint).toBe(0);
  });

  it('the first letter fades in after a pause', () => {
    const state = noteSilence(waiting, firstLetterAfterMs);
    expect(state.hint).toBe(1);
    expect(state.cue).toBe('hint');
  });

  it('the whole word fades in after a longer pause, and the word then counts as helped', () => {
    const hinted = noteSilence(noteSilence(waiting, firstLetterAfterMs), wholeWordAfterMs);
    expect(hinted.hint).toBe(2);
    const state = recite(hinted, 2);
    expect(state.marks[2]).toBe('helped');
    expect(state.hint).toBe(0);
    expect(summarizeRecital(state).toReview).toEqual([2]);
  });

  it('the first letter alone does not count as help', () => {
    const state = recite(noteSilence(waiting, firstLetterAfterMs), 2);
    expect(state.marks[2]).toBe('recited');
  });

  it('after a red word, the hints are for the word that follows it', () => {
    const red = hearRecital(waiting, WRONG.slice(0, 2));
    const state = noteSilence(red, firstLetterAfterMs);
    expect(state.next).toBe(3);
    expect(state.hint).toBe(1);
  });
});

describe('the end of a recital', () => {
  it('scores the words recited unaided, out of every word', () => {
    let state = recite(startRecital(WORDS), 0, 1);
    state = noteSilence(state, wholeWordAfterMs);
    state = recite(state, ...WORDS.map((_, index) => index).slice(2));
    const summary = summarizeRecital(state);
    expect(summary).toMatchObject({ total: 29, recited: 28, helped: 1, reachedEnd: true });
    expect(summary.score).toBeCloseTo(28 / 29);
    expect(summary.held).toBe(false);
  });

  it('a recital left before the end is not finished', () => {
    const summary = summarizeRecital(recite(startRecital(WORDS), 0, 1, 2));
    expect(summary.reachedEnd).toBe(false);
  });

  it('a red word left red at the end still counts as reached, not as recited', () => {
    let state = hearRecital(recite(startRecital(WORDS), 0, 1, 2), WRONG.slice(0, 2));
    state = recite(state, ...WORDS.map((_, index) => index).slice(4));
    const summary = summarizeRecital(state);
    expect(summary).toMatchObject({ reachedEnd: true, red: 1, recited: 28 });
    expect(summary.toReview).toEqual([3]);
  });
});

describe('the share of a word shown as its first letter', () => {
  it('is smaller for a longer word, between the configured bounds', () => {
    const short = firstLetterShare(WORDS[0] ?? ''); // بِسۡمِ
    const long = firstLetterShare(WORDS[19] ?? ''); // ٱلۡمُسۡتَقِيمَ
    expect(long).toBeLessThan(short);
    for (const word of WORDS) {
      expect(firstLetterShare(word)).toBeGreaterThanOrEqual(MEMORIZE_CONFIG.hintMinShare);
      expect(firstLetterShare(word)).toBeLessThanOrEqual(MEMORIZE_CONFIG.hintMaxShare);
    }
  });

  it('throws for something that is not one word', () => {
    expect(() => firstLetterShare('')).toThrow(TypeError);
  });
});

/** False reds found on the follow bench (D70), as the reader's: real readings, text only. */
describe('never red for a word recited correctly (D70)', () => {
  const isQuranWord = createQuranWordBook(quranWords as string[]);
  const hearAll = (words: readonly string[], heard: string) =>
    heard
      .split(' ')
      .reduce((state, word) => hearRecital(state, [word], { isQuranWord }), startRecital(words));
  const reds = (state: RecitalState) => state.everRed.length;

  it('nothing the engine writes while it understands nothing turns red', () => {
    // faraj-15 (telephone, barely audible): six words red in D68.
    const state = hearAll(
      surahWords(83),
      'فَبِمَارَكِينَ يَقْنَيْنَاهُمْ وَمَا قَنَبَتْ مَعَهُمْ لَهُمْ وَيَوْمَ يَوْجَيْنَاهُمْ تُبَتَّعُونَ أَوْحَيُونَ',
    );
    expect(reds(state)).toBe(0);
  });

  it('words the reading cut elsewhere than the text are no mistake', () => {
    // as-Sudais, 1:5: « إِيَّاكَ نَعۡبُدُ » read « إِيَّا كَنَا عَضُدُ ».
    const state = hearAll(
      WORDS,
      'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّا كَنَا عَضُدُ وَإِيَّاكَ نَسْتَعِينُ',
    );
    expect(reds(state)).toBe(0);
    expect(state.next).toBe(WORDS.indexOf('نَسۡتَعِينُ') + 1);
  });

  it('a word made up from two words heard badly is no mistake', () => {
    // faraj-107: « إِذَا ٱكۡتَالُواْ عَلَى ٱلنَّاسِ » read « يُدَكَّلُوا عَلَى النَّاسِ »: five words red in D68.
    const state = hearAll(surahWords(83), 'وَيْلٌ لِلْمُطَفِّفِينَ الَّذِينَ يُدَكَّلُوا عَلَى النَّاسِ يَسْتَوْفُونَ');
    expect(reds(state)).toBe(0);
  });

  it('the verse before, said again, is no mistake, even a long one', () => {
    const words = [...verseWords(2, 255), ...verseWords(2, 256)];
    const first = verseWords(2, 255).join(' ');
    const state = hearAll(words, `${first} ${first} ${verseWords(2, 256).slice(0, 4).join(' ')}`);
    expect(reds(state)).toBe(0);
    expect(state.next).toBe(verseWords(2, 255).length + 4);
  });

  it('a long vowel held (madd), written three times by the engine, is the word', () => {
    const state = hearAll(WORDS, `${WORDS.slice(0, 16).join(' ')} نَسْتَعِيييينُ`);
    expect(state.marks[16]).toBe('recited');
    expect(reds(state)).toBe(0);
  });

  it('after words the engine made up, the recital finds the reader again, the words between faint', () => {
    // faraj-27 (telephone): Le prof revealed 3 words of 13 in D68's rules, the reader all 13.
    const state = hearAll(
      surahWords(83),
      'وَيْلٌ لِي لَيْلٌ تَفْصُحُونَ الَّذِينَ اتَّقَى لُوا عَلَى النَّارِ سَوْفُوعَةٍ وَإِذَا كَانُوا هُمْ أَوَّلَ لُوحٌ يَكَفِّرُونَ',
    );
    expect(reds(state)).toBe(0);
    expect(state.marks.slice(0, 13).filter((mark) => mark === 'hidden')).toEqual([]);
  });

  it('a mistake heard with the next words keeps its cue (the engine gives words in batches)', () => {
    const state = hearRecital(recite(startRecital(WORDS), 0, 1, 2), [WRONG[0]!, said(4), said(5)]);
    expect(state.marks[3]).toBe('red');
    expect(state.cue).toBe('mistake');
  });

  it('a phrase the text says twice, written once by the engine, is no mistake', () => {
    // al-Afasy, 97:2-3: « لَيۡلَةُ ٱلۡقَدۡرِ لَيۡلَةُ ٱلۡقَدۡرِ خَيۡرٞ » read « لَيْلَةُ الْقَدْرِ خَيْرٌ ».
    const state = hearAll(
      surahWords(97),
      'إِنَّا أَنْزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ خَيْرٌ مِنْ أَلْفِ شَهْرٍ',
    );
    expect(reds(state)).toBe(0);
    expect(state.next).toBe(
      verseWords(97, 1).length + verseWords(97, 2).length + verseWords(97, 3).length,
    );
  });

  it('a word of the Quran amid words the engine made up proves nothing, even before a silence', () => {
    // faraj-248 (telephone): « اكۡتَالُواْ عَلَى ٱلنَّاسِ يَسۡتَوۡفُونَ » read « اكْتَالُوا وَلَمَّا هِيَ تَوْفُوعٌ ».
    const heard = hearAll(
      surahWords(83),
      'وَيْلٌ لِلْمُطَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا وَلَمَّا هِيَ تَوْفُوعٌ وَإِذَا كَانُوا هُمْ أَوْ وَجَنُونٌ يُخْفِرُونَ',
    );
    expect(reds(noteSilence(heard, mistakeAfterSilenceMs * 2))).toBe(0);
  });

  it('words further on are the reader there, never a mistake, even before a silence', () => {
    // faraj-200: « وَإِذَا كَالُوهُمۡ أَو » dropped by the engine.
    const heard = hearAll(
      surahWords(83),
      'وَيْلٌ لِلْمُطَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّاسِ يَسْتَوْفُونَ وَزَنُوهُمْ يُخْسِرُونَ',
    );
    expect(reds(noteSilence(heard, mistakeAfterSilenceMs * 2))).toBe(0);
    expect(heard.next).toBe(13);
  });

  it('two words read as one (idgham) reveal both', () => {
    const state = hearAll(verseWords(2, 8), 'وَمِنَنَّاسِ مَنْ');
    expect(state.marks.slice(0, 4)).toEqual(['recited', 'recited', 'recited', 'hidden']);
  });

  it('other words of the Quran said in place of the right one are still red', () => {
    const state = hearAll(WORDS, 'بِسْمِ اللَّهِ الرَّحْمَنِ النَّاسِ الْخَنَّاسِ');
    expect(state.everRed).toEqual([3]);
  });
});

describe('the words of a reading not confirmed yet (D70)', () => {
  const afterTwo = recite(startRecital(WORDS), 0, 1);

  it('appear as they would, without moving the recital, without a cue', () => {
    const shown = previewRecital(afterTwo, [said(2), said(3)]);
    expect(shown.marks.slice(0, 5)).toEqual(['recited', 'recited', 'recited', 'recited', 'hidden']);
    expect(shown.cue).toBe('none');
    expect(afterTwo.marks[2]).toBe('hidden');
  });

  it('never turn a word red', () => {
    expect(previewRecital(afterTwo, WRONG).marks[2]).toBe('hidden');
    expect(previewRecital(afterTwo, WRONG)).toBe(afterTwo);
  });

  it('show the recital itself when there is nothing new', () => {
    expect(previewRecital(afterTwo, [])).toBe(afterTwo);
  });
});

describe('the silence the hints count (D70)', () => {
  it('is none while a voice is heard, however long: a long madd is no hesitation', () => {
    const silence = recitalSilence(0).voice(true, 1000);
    expect(silence.silentMs(9000)).toBe(0);
  });

  it('counts from the moment the voice stops', () => {
    const silence = recitalSilence(0).voice(true, 1000).voice(false, 4000);
    expect(silence.silentMs(4500)).toBe(500);
  });

  it('counts from the last word heard when it came later than the voice', () => {
    const silence = recitalSilence(0).voice(true, 1000).voice(false, 2000).heard(2600);
    expect(silence.silentMs(3600)).toBe(1000);
  });

  it('counts from the start when nothing was heard yet', () => {
    expect(recitalSilence(500).silentMs(3500)).toBe(3000);
  });

  it('no red while the voice is held after a wrong word', () => {
    const suspect = hearRecital(recite(startRecital(WORDS), 0, 1, 2), [WRONG[0] ?? '']);
    const silence = recitalSilence(0).heard(1000).voice(true, 1100);
    expect(noteSilence(suspect, silence.silentMs(1000 + mistakeAfterSilenceMs * 3)).marks[3]).toBe(
      'hidden',
    );
  });
});
