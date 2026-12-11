import { followAt, type SurahTimings } from '@/domain/audio';
import type { VerseRef } from '@/domain/quran';
import type { SessionState } from '@/data/audio';
import type { TrackWord, VerseLook, WordLook } from '@/features/reader/follow-model';
import type { ReaderScript } from '@/store';

/** The verse heard, and the words said in it (from 1, as the timings count them), or null. */
export interface ListeningLight {
  readonly verse: VerseRef;
  /**
   * The words the timings name at this instant, or null when the timings cannot serve this verse
   * (none for the surah, or they count its words otherwise than the text shown).
   */
  readonly words: { readonly first: number; readonly last: number } | null;
  /** The silence to say the verse back (« À toi »): there the whole verse is lit. */
  readonly sayBack: boolean;
}

/**
 * The timings are compared with the verse as the reader shows it in `listeningLook`: here, any
 * count of words is accepted.
 */
const ANY_WORD_COUNT = Number.MAX_SAFE_INTEGER;

/**
 * What the reader lights while a reciter is heard (rule 8): the word said, word by word from the
 * first word of the verse (D144); the whole verse only in the silence to say it back (« À toi »,
 * the text waits for the person); nothing during the basmala, nor when nothing plays.
 */
export function listeningLight(
  session: SessionState,
  timings: SurahTimings | null,
): ListeningLight | null {
  if (session.phase === 'idle' || session.phase === 'ended' || session.phase === 'unavailable') {
    return null;
  }
  const { item } = session;
  if (item.kind === 'basmala') return null;
  if (session.phase === 'sayBack') return { verse: item.verse, words: null, sayBack: true };
  const light = followAt({
    item,
    timings,
    positionMs: session.positionMs,
    displayedWordCount: ANY_WORD_COUNT,
  });
  if (light.kind === 'words') {
    return {
      verse: item.verse,
      words: { first: light.firstWord, last: light.lastWord },
      sayBack: false,
    };
  }
  return { verse: item.verse, words: null, sayBack: false };
}

/**
 * How a verse looks: the words said lie in the pool of light (the same as for the person's own
 * voice, owner's decision of 3 December 2026), every other word keeps its ink.
 *
 * No light at all (null) when the timings cannot serve this verse — none for the surah, they name
 * more words than the verse shown, or the simple script counts its words otherwise than the
 * Uthmani text the timings follow: the verse is never painted as a whole while a reciter is heard
 * (owner's word of 11 December 2026, D144); the reading mark (`listeningTarget`) still follows the
 * voice. The whole verse is lit in the silence to say it back only.
 */
export function listeningLook(
  light: ListeningLight | null,
  ref: VerseRef,
  wordCount: number,
  uthmaniWordCount: number,
  script: ReaderScript,
): VerseLook | null {
  if (light === null || light.verse.surah !== ref.surah || light.verse.verse !== ref.verse) {
    return null;
  }
  const { words } = light;
  if (light.sayBack) return { kind: 'verse', look: 'current' };
  const isAligned = script === 'uthmani' || wordCount === uthmaniWordCount;
  if (words === null || !isAligned || words.last > wordCount) return null;
  const looks: WordLook[] = Array.from({ length: wordCount }, (_, index) =>
    index + 1 >= words.first && index + 1 <= words.last ? 'current' : 'plain',
  );
  return { kind: 'words', looks };
}

/** The place the reader keeps at its reading line: the first word lit, or the verse's start. */
export function listeningTarget(
  light: ListeningLight | null,
  pageOfVerse: (ref: VerseRef) => number,
): TrackWord | null {
  if (light === null) return null;
  return {
    surah: light.verse.surah,
    verse: light.verse.verse,
    word: light.words === null ? 0 : light.words.first - 1,
    page: pageOfVerse(light.verse),
    text: '',
  };
}
