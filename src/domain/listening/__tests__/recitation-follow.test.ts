import quranWords from '../../../../assets/recognition/quran-words.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { createQuranWordBook } from '../../recognition';
import {
  followRecitation,
  previewRecitation,
  startFollowing,
  type FollowState,
} from '../recitation-follow';

/** 18:10 as the data writes it (Uthmani), cut into its words. */
const VERSE = 'إِذۡ أَوَى ٱلۡفِتۡيَةُ إِلَى ٱلۡكَهۡفِ فَقَالُواْ رَبَّنَآ ءَاتِنَا مِن لَّدُنكَ رَحۡمَةٗ'.split(' ');

function hear(state: FollowState, ...words: string[]): FollowState {
  return followRecitation(state, VERSE, words);
}

/** Where the following is, without its memory of the words heard. */
function place(state: FollowState) {
  return { next: state.next, current: state.current, reread: state.reread };
}

describe('following a recitation word by word', () => {
  it('starts before the first word, with nothing recited and nothing to read again', () => {
    expect(place(startFollowing(0))).toEqual({ next: 0, current: null, reread: null });
    expect(place(startFollowing(3))).toEqual({ next: 3, current: null, reread: null });
  });

  it('moves on with every word recited as written, whatever the spelling of the engine', () => {
    let state = hear(startFollowing(0), 'إذ');
    expect(place(state)).toEqual({ next: 1, current: 0, reread: null });
    state = hear(state, 'أوى', 'الفتية');
    expect(place(state)).toEqual({ next: 3, current: 2, reread: null });
  });

  it('a word the engine did not give is passed over without red: the engine drops words (D68)', () => {
    const state = hear(startFollowing(0), 'إذ', 'الفتية');
    expect(place(state)).toEqual({ next: 3, current: 2, reread: null });
  });

  it('one clearly other word is only a suspicion: the engine may have misheard (D70)', () => {
    const state = hear(startFollowing(0), 'إذ', 'يعلمون');
    expect(place(state)).toEqual({ next: 1, current: 0, reread: null });
  });

  it('two clearly other words: the word is to be read again, and the place does not move', () => {
    const state = hear(startFollowing(0), 'إذ', 'يعلمون', 'يسمعون');
    expect(place(state)).toEqual({ next: 1, current: 0, reread: 1 });
  });

  it('a word misread in its place stays red when the recitation goes on with the next word', () => {
    const state = hear(startFollowing(0), 'إذ', 'يعلمون', 'الفتية');
    expect(place(state)).toEqual({ next: 3, current: 2, reread: 1 });
  });

  it('a word close to the expected one is waited on, never red (D68)', () => {
    // Half of its letters or more agree: transcription noise, not evidence of a mistake.
    const state = hear(startFollowing(0), 'إذ', 'أوا');
    expect(place(state).reread).toBeNull();
  });

  it('the word read again correctly clears the reminder', () => {
    const misread = hear(startFollowing(0), 'إذ', 'يعلمون', 'يسمعون');
    expect(place(hear(misread, 'أوى'))).toEqual({ next: 2, current: 1, reread: null });
  });

  it("the isti'adha and the basmala said before the first word are not mistakes (D68)", () => {
    const state = hear(
      startFollowing(0),
      'أعوذ',
      'بالله',
      'من',
      'الشيطان',
      'الرجيم',
      'بسم',
      'الله',
      'الرحمن',
      'الرحيم',
    );
    expect(place(state)).toEqual({ next: 0, current: null, reread: null });
    expect(place(hear(state, 'إذ'))).toEqual({ next: 1, current: 0, reread: null });
  });

  it('words already recited, said again (a run at the verse), are not mistakes (D68)', () => {
    const state = hear(startFollowing(0), 'إذ', 'أوى', 'الفتية', 'إلى');
    const again = hear(state, 'إذ', 'أوى', 'الفتية');
    expect(place(again)).toEqual({ next: 4, current: 3, reread: null });
    expect(place(hear(again, 'إلى', 'الكهف'))).toEqual({ next: 5, current: 4, reread: null });
  });

  it('three words in a row heard further on: the place jumps there, the first word left out is red (D68)', () => {
    // A verse left out: the reader goes on further, and the following finds them again.
    const state = hear(startFollowing(0), 'إذ', 'فقالوا', 'ربنا', 'آتنا');
    expect(place(state)).toEqual({ next: 8, current: 7, reread: 1 });
    expect(place(hear(state, 'من'))).toEqual({ next: 9, current: 8, reread: null });
  });

  it('one or two words found further on are not enough to jump', () => {
    const state = hear(startFollowing(0), 'إذ', 'فقالوا', 'ربنا');
    expect(state.next).toBe(1);
  });

  it('stays at the end once the last word is recited, and ignores what comes after', () => {
    let state = startFollowing(VERSE.length - 1);
    state = hear(state, 'رحمة');
    expect(place(state)).toEqual({ next: VERSE.length, current: VERSE.length - 1, reread: null });
    expect(hear(state, 'إذ')).toBe(state);
  });

  it('ignores words with no letter, and refuses a place outside the words', () => {
    const state = startFollowing(0);
    expect(hear(state, '۝')).toBe(state);
    expect(() => startFollowing(-1)).toThrow(RangeError);
    expect(() => followRecitation({ ...startFollowing(0), next: 99 }, VERSE, [])).toThrow(
      RangeError,
    );
  });

  it('takes a word spelled a little wrong by the engine for the word recited', () => {
    // Whisper tiny on 36:3 wrote « الْمُرْسِلِ » for ٱلۡمُرۡسَلِينَ (measured, D42).
    const words = 'إِنَّكَ لَمِنَ ٱلۡمُرۡسَلِينَ عَلَىٰ صِرَٰطٖ مُّسۡتَقِيمٖ'.split(' ');
    const state = followRecitation(startFollowing(0), words, ['إِنَّكَ', 'لَمِنَ', 'الْمُرْسِلِ']);
    expect(place(state)).toEqual({ next: 3, current: 2, reread: null });
  });

  it('a word repeated by the reader, or given twice by the engine, is not a mistake', () => {
    const state = hear(startFollowing(0), 'إذ', 'أوى');
    expect(place(hear(state, 'أوى'))).toEqual(place(state));
  });
});

describe('the words of a reading not confirmed yet (D68)', () => {
  it('light the words they reach, without moving the following itself', () => {
    const state = hear(startFollowing(0), 'إذ');
    const shown = previewRecitation(state, VERSE, ['أوى', 'الفتية']);
    expect(place(shown)).toEqual({ next: 3, current: 2, reread: null });
    expect(place(state)).toEqual({ next: 1, current: 0, reread: null });
  });

  it('never make a word red, and keep the red of the confirmed words', () => {
    const state = hear(startFollowing(0), 'إذ');
    expect(previewRecitation(state, VERSE, ['قال', 'كتب']).reread).toBeNull();
    const misread = hear(startFollowing(0), 'إذ', 'يعلمون', 'يسمعون');
    expect(previewRecitation(misread, VERSE, ['كتب']).reread).toBe(1);
  });

  it('show the confirmed state when there is nothing new', () => {
    const state = hear(startFollowing(0), 'إذ');
    expect(previewRecitation(state, VERSE, [])).toBe(state);
  });
});

/**
 * False reds found on the follow bench (D70): real readings of the speech engine, text only. Each
 * class of cause has its case; a real mistake (another word of the Quran) is still red.
 */
describe('never red for a word read correctly (D70)', () => {
  const QURAN = uthmani as unknown as Readonly<Record<string, readonly string[]>>;
  const words = (surah: number, from: number, to: number) =>
    QURAN[String(surah)]!.slice(from - 1, to).flatMap((verse) => verse.split(' '));
  const isQuranWord = createQuranWordBook(quranWords as string[]);
  const follow = (page: readonly string[], heard: string) =>
    followRecitation(startFollowing(0), page, heard.split(' '), { isQuranWord });
  const AL_MUTAFFIFIN = words(83, 1, 3);
  const AL_FATIHA = words(1, 1, 7);

  it('a basmala the engine wrote badly, before the first word, is no mistake', () => {
    // faraj-2 (telephone): « بسم الله الرحمن الرحيم » read « وَإِلَّهِ الرَّحْمَنِ الرَّحِيمِ ».
    const state = follow(AL_MUTAFFIFIN, 'وَإِلَّهِ الرَّحْمَنِ الرَّحِيمِ وَيْلٌ');
    expect(place(state)).toEqual({ next: 1, current: 0, reread: null });
  });

  it('a word the engine made up from a word heard badly is no evidence', () => {
    // faraj-2: « كَالُوهُمۡ أَو وَّزَنُوهُمۡ يُخۡسِرُونَ » read « كَالُوهُمْ مَوْوَزَانٌ يُخْفِرُونَ ».
    const state = follow(
      AL_MUTAFFIFIN,
      'وَيْلٌ لِلْمُطَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّاسِ يَسْتَوْفُونَ وَإِذَا كَالُوهُمْ مَوْوَزَانٌ يُخْفِرُونَ',
    );
    expect(state.reread).toBeNull();
    expect(state.next).toBe(AL_MUTAFFIFIN.length);
  });

  it('a word only close to the expected one moves the place on, so the next is compared with the next', () => {
    // faraj-51: « أَو وَّزَنُوهُمۡ يُخۡسِرُونَ » read « أَوْ وَزَنُوا يُذْكِرُونَ »: « يُذْكِرُونَ » was
    // compared with وَّزَنُوهُمۡ, still awaited, and made it red.
    const state = follow(
      AL_MUTAFFIFIN,
      'وَيْلٌ لِلْمُطَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّاسِ يَخْتَوْفُونَ وَإِذَا كَالُوهُمْ أَوْ وَزَنُوا يُذْكِرُونَ',
    );
    expect(state.reread).toBeNull();
    expect(state.next).toBe(AL_MUTAFFIFIN.length);
  });

  it('words the reading cut elsewhere than the text are no mistake', () => {
    // as-Sudais, 1:5: « إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ » read « إِيَّا كَنَا عَضُدُ وَإِيَّاكَ نَسْتَعِينَ ».
    const state = follow(
      AL_FATIHA,
      'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ إِيَّا كَنَا عَضُدُ وَإِيَّاكَ نَسْتَعِينَ',
    );
    expect(state.reread).toBeNull();
    expect(state.next).toBe(AL_FATIHA.indexOf('نَسۡتَعِينُ') + 1);
  });

  it('two words read as one (idgham) move the place over both', () => {
    const page = words(2, 8, 8);
    const state = follow(page, 'وَمِنَنَّاسِ مَنْ يَقُولُ');
    expect(place(state)).toEqual({ next: 4, current: 3, reread: null });
  });

  it('a word the engine wrote while it understood nothing is no evidence', () => {
    // faraj-15 (telephone, barely audible): nothing matched for several words.
    const state = follow(AL_MUTAFFIFIN, 'وَيْلٌ يَقْنَيْنَاهُمْ قَنَبَتْ مَعَهُمْ يُقَنِّي لَهُمْ');
    expect(state.reread).toBeNull();
  });

  it('another word of the Quran said in place of the right one is still red', () => {
    const state = follow(
      AL_FATIHA,
      'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحْمَنِ الرَّحِيمِ فَسَبِّحْ يَوْمِ',
    );
    expect(state.reread).toBe(AL_FATIHA.indexOf('مَٰلِكِ'));
  });

  it('one word the reading cut in two and spelled badly is no mistake', () => {
    // faraj-27: « كَالُوهُمۡ » read « كَانُوا هُمْ ».
    const state = follow(
      AL_MUTAFFIFIN,
      'وَيْلٌ لِلْمُطَفِّفِينَ الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّاسِ يَسْتَوْفُونَ وَإِذَا كَانُوا هُمْ أَوْ وَزَنُوهُمْ يُخْسِرُونَ',
    );
    expect(state.reread).toBeNull();
    expect(state.next).toBe(AL_MUTAFFIFIN.length);
  });

  it('a long vowel held (madd), written three times by the engine, is the word', () => {
    const page = words(1, 7, 7);
    const state = follow(page, page.slice(0, -1).join(' ') + ' الضَّالِّييينَ');
    expect(place(state)).toEqual({ next: page.length, current: page.length - 1, reread: null });
  });

  it('a phrase the text says twice, written once by the engine, is no word left out', () => {
    // al-Afasy, 97:2-3: « لَيۡلَةُ ٱلۡقَدۡرِ » said twice, written once.
    const page = words(97, 1, 3);
    const state = follow(page, 'إِنَّا أَنْزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ خَيْرٌ مِنْ أَلْفِ شَهْرٍ');
    expect(state.reread).toBeNull();
    expect(state.next).toBe(page.length);
  });

  it('a red word stays red a few words while the reader goes on, even in the same batch', () => {
    // husary, 59:22 (wrong word simulated): « إِلَّا فَسَبِّحْ عَالِمُ ٱلۡغَيۡبِ » in two batches; the red
    // was cleared by « ٱلۡغَيۡبِ » in the same batch, and never shown.
    const page = words(59, 22, 22);
    const state = follow(page, 'هُوَ اللَّهُ الَّذِي لَا إِلَهَ إِلَّا فَسَبِّحْ عَالِمُ الْغَيْبِ');
    expect(state.reread).toBe(6);
    const later = followRecitation(state, page, 'وَالشَّهَادَةِ هُوَ الرَّحْمَنُ الرَّحِيمُ'.split(' '), {
      isQuranWord,
    });
    expect(later.reread).toBeNull();
  });

  it('the verse before said again, a long one, is no mistake', () => {
    const page = words(2, 255, 256);
    const first = QURAN['2']![254]!;
    const state = follow(
      page,
      `${first} ${first} ${QURAN['2']![255]!.split(' ').slice(0, 3).join(' ')}`,
    );
    expect(state.reread).toBeNull();
    expect(state.next).toBe(first.split(' ').length + 3);
  });

  it('two words left out, then the recitation found further on: the engine dropped them, no red', () => {
    // as-Sudais, 1:1 in noise: « بِسْمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ » read « بِسْبِ اللَّهِ ».
    const state = follow(AL_FATIHA, 'بِسْبِ اللَّهِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ');
    expect(state.reread).toBeNull();
    expect(state.next).toBe(AL_FATIHA.indexOf('ٱلۡعَٰلَمِينَ') + 1);
  });

  it('a short word the engine wrote for the start of a word is no evidence', () => {
    // faraj-27: « وَيۡلٞ لِّلۡمُطَفِّفِينَ » read « وَيْلٌ لِي » at the end of a reading.
    expect(follow(AL_MUTAFFIFIN, 'وَيْلٌ لِي لِلْمُطَفِّفِينَ').reread).toBeNull();
  });

  it('a wrong word, then the reader goes on: the word stays red behind', () => {
    const state = follow(AL_FATIHA, 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ يَسْمَعُونَ الرَّحْمَنِ');
    expect(state.reread).toBe(AL_FATIHA.indexOf('ٱلۡعَٰلَمِينَ'));
  });

  it('a short word of the Quran alone in place of the right one, in noise, is no proof', () => {
    // Abdulbasit, 55:3 at 10 dB of noise: « خَلَقَ ٱلۡإِنسَٰنَ » read « صَدَقَ الْإِنْسَانَ ».
    const page = words(55, 1, 4);
    const state = follow(page, 'الرَّحْمَنُ عَلَّمَ الْقُرْآنَ صَدَقَ الْإِنْسَانَ عَلَّمَهُ');
    expect(state.reread).toBeNull();
  });
});
