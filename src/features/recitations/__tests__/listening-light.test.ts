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
      words: { first: 2, last: 3 },
      sayBack: false,
    });
  });

  // D144: at the start of a verse the light sits on its first word, never on the whole verse.
  it('lights the first word at the start of a verse', () => {
    expect(listeningLight(playing(50), timings)).toEqual({
      verse,
      words: { first: 1, last: 1 },
      sayBack: false,
    });
  });

  it('names no word when there are no timings', () => {
    expect(listeningLight(playing(800), null)).toEqual({ verse, words: null, sayBack: false });
  });

  it('keeps the light while paused, and on the whole verse in the silence to say it back', () => {
    expect(listeningLight(playing(800, 'paused'), timings)).toEqual({
      verse,
      words: { first: 2, last: 3 },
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
  const light = { verse, words: { first: 2, last: 3 }, sayBack: false };

  it('lights the words said in the pool of light and leaves the others in their ink', () => {
    expect(listeningLook(light, verse, 5, 5, 'uthmani')).toEqual({
      kind: 'words',
      looks: ['plain', 'current', 'current', 'plain', 'plain'],
    });
  });

  it('leaves every other verse as it is', () => {
    expect(listeningLook(light, { surah: 12, verse: 81 }, 5, 5, 'uthmani')).toBeNull();
  });

  // D144: when the timings cannot serve, the text keeps its ink; only the reading mark follows.
  it('lights nothing when the timings name more words than the verse shown', () => {
    expect(
      listeningLook(
        { verse, words: { first: 6, last: 6 }, sayBack: false },
        verse,
        5,
        5,
        'uthmani',
      ),
    ).toBeNull();
  });

  it('lights nothing when no word is named and the verse is not waiting to be said back', () => {
    expect(
      listeningLook({ verse, words: null, sayBack: false }, verse, 5, 5, 'uthmani'),
    ).toBeNull();
  });

  it('in the simple script, lights nothing when its words are counted differently', () => {
    expect(listeningLook(light, verse, 4, 5, 'imlaei')).toBeNull();
    expect(listeningLook(light, verse, 5, 5, 'imlaei')).toMatchObject({ kind: 'words' });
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
      listeningTarget({ verse, words: { first: 2, last: 3 }, sayBack: false }, () => 245),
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
