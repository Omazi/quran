import type { SurahTimings } from '@/domain/audio';
import type { SessionState } from '@/data/audio';

import { listeningLight, listeningLook, listeningTarget } from '../listening-light';

const verse = { surah: 12, verse: 80 };
const item = { kind: 'verse', verse, recording: verse } as const;
const timings: SurahTimings = {
  reciterId: 'mishary-alafasy',
  surah: 12,
  verses: Array.from({ length: 111 }, (_, index) =>
    index === 79
      ? [
          { firstWord: 1, lastWord: 1, startMs: 100, endMs: 600 },
          { firstWord: 2, lastWord: 3, startMs: 700, endMs: 1500 },
        ]
      : [],
  ),
};
const playing = (positionMs: number, phase: 'playing' | 'paused' = 'playing'): SessionState => ({
  phase,
  item,
  index: 0,
  step: null,
  positionMs,
  durationMs: 3000,
});

describe('the light of the voice in the reader (D103)', () => {
  it('lights the word the reciter says', () => {
    expect(listeningLight(playing(800), timings)).toEqual({
      verse,
      words: { first: 2, last: 3, wordCount: 3, untimedAfterFirst: 0 },
      sayBack: false,
    });
  });

  // D144: at the start of a verse the light sits on its first word, never on the whole verse.
  it('lights the first word at the start of a verse', () => {
    expect(listeningLight(playing(50), timings)).toEqual({
      verse,
      words: { first: 1, last: 1, wordCount: 3, untimedAfterFirst: 0 },
      sayBack: false,
    });
  });

  it('names no word when there are no timings', () => {
    expect(listeningLight(playing(800), null)).toEqual({ verse, words: null, sayBack: false });
  });

  it('keeps the light while paused, and on the whole verse in the silence to say it back', () => {
    expect(listeningLight(playing(800, 'paused'), timings)).toEqual({
      verse,
      words: { first: 2, last: 3, wordCount: 3, untimedAfterFirst: 0 },
      sayBack: false,
    });
    const step = {
      kind: 'sayBack',
      verse,
      listen: 1,
      listensOfVerse: 3,
      pass: 1,
      passes: 1,
    } as const;
    expect(
      listeningLight({ phase: 'sayBack', item, index: null, step, silenceMs: 4000 }, timings),
    ).toEqual({ verse, words: null, sayBack: true });
  });

  it('lights nothing during the basmala, when nothing plays, or when it cannot play', () => {
    const basmala = { kind: 'basmala', surah: 13, recording: { surah: 1, verse: 1 } } as const;
    expect(
      listeningLight(
        { phase: 'playing', item: basmala, index: 0, step: null, positionMs: 800, durationMs: 0 },
        timings,
      ),
    ).toBeNull();
    expect(listeningLight({ phase: 'idle' }, timings)).toBeNull();
    expect(
      listeningLight({ phase: 'unavailable', item, index: 0, step: null, reason: 'offline' }, null),
    ).toBeNull();
  });
});

describe('how a verse looks while a reciter is heard', () => {
  const light = {
    verse,
    words: { first: 2, last: 3, wordCount: 5, untimedAfterFirst: 0 },
    sayBack: false,
  };

  it('lights the words said in the pool of light and leaves the others in their ink', () => {
    expect(listeningLook(light, verse, 5, 5, 'uthmani')).toEqual({
      kind: 'words',
      looks: ['plain', 'current', 'current', 'plain', 'plain'],
    });
  });

  it('leaves every other verse as it is', () => {
    expect(listeningLook(light, { surah: 12, verse: 81 }, 5, 5, 'uthmani')).toBeNull();
  });

  // D144: when the timings cannot be read on the text, the text keeps its ink; only the reading
  // mark follows. D145: that is now a shape the table does not explain, not a verse of the 61.
  it('lights nothing when the timings name more words than the table explains', () => {
    const named = { first: 6, last: 6, wordCount: 6, untimedAfterFirst: 0 };
    expect(
      listeningLook({ verse, words: named, sayBack: false }, verse, 5, 5, 'uthmani'),
    ).toBeNull();
  });

  it('lights nothing when no word is named and the verse is not waiting to be said back', () => {
    expect(
      listeningLook({ verse, words: null, sayBack: false }, verse, 5, 5, 'uthmani'),
    ).toBeNull();
  });

  it('in the simple script, lights nothing when the table does not explain the count', () => {
    // 12:80 is not one of the 61 verses: a count of its own there is a shape we do not know.
    expect(listeningLook(light, verse, 4, 5, 'imlaei')).toBeNull();
    expect(listeningLook(light, verse, 6, 5, 'imlaei')).toBeNull();
    expect(listeningLook(light, verse, 5, 5, 'imlaei')).toMatchObject({ kind: 'words' });
  });

  // D145, the 61 verses of the simple spelling: 2:77 writes « أَولَا », the first word of the
  // timings, as « أَو لَا » — ten words shown for nine. The pool of light covers both.
  it('in the simple script, covers both words of a word the timings count as one', () => {
    const ref = { surah: 2, verse: 77 };
    const words = { first: 1, last: 1, wordCount: 9, untimedAfterFirst: 0 };
    expect(listeningLook({ verse: ref, words, sayBack: false }, ref, 10, 9, 'imlaei')).toEqual({
      kind: 'words',
      looks: ['current', 'current', ...Array<string>(8).fill('plain')],
    });
    // The word after it keeps its place: the timings' word 2 is the third word shown.
    expect(
      listeningLook(
        { verse: ref, words: { ...words, first: 2, last: 2 }, sayBack: false },
        ref,
        10,
        9,
        'imlaei',
      ),
    ).toMatchObject({ looks: ['plain', 'plain', 'current', ...Array<string>(7).fill('plain')] });
  });

  // D145, the three verses of the Uthmani shown: 15:7 writes « لَو ما », two words of the timings,
  // as « لَّوۡمَا » — seven words shown for eight. Both light that one word.
  it('in the Uthmani shown, lights one word for two words of the timings', () => {
    const ref = { surah: 15, verse: 7 };
    const words = { first: 1, last: 1, wordCount: 8, untimedAfterFirst: 0 };
    const plain6 = Array<string>(6).fill('plain');
    expect(listeningLook({ verse: ref, words, sayBack: false }, ref, 7, 7, 'uthmani')).toEqual({
      kind: 'words',
      looks: ['current', ...plain6],
    });
    expect(
      listeningLook(
        { verse: ref, words: { ...words, first: 2, last: 2 }, sayBack: false },
        ref,
        7,
        7,
        'uthmani',
      ),
    ).toMatchObject({ looks: ['current', ...plain6] });
    expect(
      listeningLook(
        { verse: ref, words: { ...words, first: 3, last: 3 }, sayBack: false },
        ref,
        7,
        7,
        'uthmani',
      ),
    ).toMatchObject({ looks: ['plain', 'current', 'plain', 'plain', 'plain', 'plain', 'plain'] });
    // In the simple spelling the same verse is cut as the timings cut it: word for word.
    expect(listeningLook({ verse: ref, words, sayBack: false }, ref, 8, 7, 'imlaei')).toMatchObject(
      { looks: ['current', ...plain6, 'plain'] },
    );
  });

  // « À toi » (sayBack) is another matter: there the text waits for the person's voice and the
  // whole verse is lit (decision of an earlier day, left as it is by D144).
  it('lights the whole verse in the silence to say it back', () => {
    expect(listeningLook({ verse, words: null, sayBack: true }, verse, 5, 5, 'uthmani')).toEqual({
      kind: 'verse',
      look: 'current',
    });
    expect(listeningLook({ verse, words: null, sayBack: true }, verse, 4, 5, 'imlaei')).toEqual({
      kind: 'verse',
      look: 'current',
    });
  });
});

describe('the reader keeps the verse heard on screen', () => {
  it('aims at the first word lit, on the page of the verse', () => {
    expect(
      listeningTarget(
        { verse, words: { first: 2, last: 3, wordCount: 5, untimedAfterFirst: 0 }, sayBack: false },
        () => 245,
      ),
    ).toEqual({
      surah: 12,
      verse: 80,
      word: 1,
      page: 245,
      text: '',
    });
    expect(listeningTarget({ verse, words: null, sayBack: true }, () => 245)).toMatchObject({
      word: 0,
    });
    expect(listeningTarget(null, () => 245)).toBeNull();
  });
});
