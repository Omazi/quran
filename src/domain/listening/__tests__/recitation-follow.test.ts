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

  it('a word clearly misread is to be read again, and the place does not move', () => {
    const state = hear(startFollowing(0), 'إذ', 'قال');
    expect(place(state)).toEqual({ next: 1, current: 0, reread: 1 });
  });

  it('a word misread in its place stays red when the recitation goes on with the next word', () => {
    const state = hear(startFollowing(0), 'إذ', 'قال', 'الفتية');
    expect(place(state)).toEqual({ next: 3, current: 2, reread: 1 });
  });

  it('a word close to the expected one is waited on, never red (D68)', () => {
    // Half of its letters or more agree: transcription noise, not evidence of a mistake.
    const state = hear(startFollowing(0), 'إذ', 'أوا');
    expect(place(state).reread).toBeNull();
  });

  it('the word read again correctly clears the reminder', () => {
    const misread = hear(startFollowing(0), 'إذ', 'قال');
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
    const misread = hear(startFollowing(0), 'إذ', 'قال');
    expect(previewRecitation(misread, VERSE, ['كتب']).reread).toBe(1);
  });

  it('show the confirmed state when there is nothing new', () => {
    const state = hear(startFollowing(0), 'إذ');
    expect(previewRecitation(state, VERSE, [])).toBe(state);
  });
});
