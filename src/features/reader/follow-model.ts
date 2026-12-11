/**
 * Following a recitation in the vertical reader (docs/specs/reader.md, section 3b; owner's
 * decision of 25 November 2026). Pure functions: the track of words the voice is followed on, how
 * each verse looks as it goes, the pages it has fully followed, and where the scroll goes.
 *
 * The voice is always matched on the Uthmani words, the text of the mushaf (`followRecitation`,
 * `isSameWordHeard`). In the simple script, a verse whose words are as many as in the Uthmani text
 * is lit word by word, by position; a verse whose two spellings count their words differently
 * (61 verses) is lit word by word too, through the correspondence of D145 (D147). Only a verse
 * whose cut the correspondence cannot explain falls back on the whole verse.
 */

import { shownWordCut } from '@/data/audio';
import { quranStructure } from '@/data/quran';
import { shownWordLooks, type FollowedWordLook } from '@/domain/audio';
import type { FollowState } from '@/domain/listening';
import { splitVerseWords, type VerseRef } from '@/domain/quran';
import type { ReaderScript } from '@/store';

import { READER_CONFIG } from './config';

/** One word of the track, in reading order. */
export interface TrackWord extends VerseRef {
  /** Position of the word in its verse, from 0. */
  readonly word: number;
  readonly page: number;
  /** The word exactly as the Uthmani text writes it. */
  readonly text: string;
}

/**
 * `plain`: a word drawn as on any page, in its own ink. While a reciter is heard (D103) only the
 * word recited is lit; the rest of the text keeps its ink (owner's decision: the Quran is never
 * greyed). `trail1` and `trail2` are the wake of that light on the two words said just before
 * (D146): the same light, weaker, the ink untouched.
 */
export type WordLook = 'read' | 'current' | 'reread' | 'upcoming' | 'plain' | 'trail1' | 'trail2';

/** The wake's looks, strongest first: as many as `READER_CONFIG.recitedLight.trailShares` asks. */
const TRAIL_LOOKS: readonly WordLook[] = ['trail1', 'trail2'];

export type VerseLook =
  | { readonly kind: 'words'; readonly looks: readonly WordLook[] }
  | { readonly kind: 'verse'; readonly look: Exclude<WordLook, 'upcoming' | 'plain'> };

/**
 * The wake of the recitation (D146, mockup `lecteur-v2`, recommendation A of question 2, still to
 * be settled by the owner): the words said just before the word recited keep a share of its
 * light, so the eye knows which way the voice is going when it comes back to the page. One named
 * list rules it, `READER_CONFIG.recitedLight.trailShares`: shorten it for one word, empty it for
 * none; nothing else changes.
 *
 * Only a word drawn in its own ink takes a wake. While the person recites, the words said are
 * already green (`read`), which says « you said it right »: two signs on one word would unsay
 * each other. The wake stops at the first word that is not plain, and stays inside its verse —
 * a verse draws itself, and the words before its first one belong to another one.
 */
export function looksWithTrail(looks: readonly WordLook[]): readonly WordLook[] {
  const steps = Math.min(READER_CONFIG.recitedLight.trailShares.length, TRAIL_LOOKS.length);
  const current = looks.indexOf('current');
  if (steps === 0 || current <= 0) return looks;
  const withTrail = [...looks];
  for (let step = 0; step < steps; step += 1) {
    const index = current - 1 - step;
    if (index < 0 || withTrail[index] !== 'plain') break;
    withTrail[index] = TRAIL_LOOKS[step]!;
  }
  return withTrail;
}

/** The words of `pageCount` pages from the verse `start`, never past the end of the Quran. */
export function buildFollowTrack(
  start: VerseRef,
  uthmaniTextOf: (ref: VerseRef) => string,
  pageCount: number,
): readonly TrackWord[] {
  quranStructure.assertVerse(start);
  const firstPage = quranStructure.pageOfVerse(start);
  const lastPage = firstPage + pageCount - 1;
  const track: TrackWord[] = [];
  let ref: VerseRef | null = start;
  while (ref !== null) {
    const page = quranStructure.pageOfVerse(ref);
    if (page > lastPage) break;
    splitVerseWords(uthmaniTextOf(ref)).forEach((text, word) => {
      track.push({ surah: ref!.surah, verse: ref!.verse, word, page, text });
    });
    ref = nextVerse(ref);
  }
  return track;
}

/** The verse after this one, or null after the last verse of the Quran. */
export function nextVerse({ surah, verse }: VerseRef): VerseRef | null {
  if (verse < quranStructure.surah(surah).verseCount) return { surah, verse: verse + 1 };
  return surah < quranStructure.surahs.length ? { surah: surah + 1, verse: 1 } : null;
}

function lookAt(index: number, state: FollowState): FollowedWordLook {
  if (index === state.reread) return 'reread';
  if (index === state.current) return 'current';
  return index < state.next ? 'read' : 'upcoming';
}

/**
 * How a verse looks: null when the voice has not reached it (it is drawn as usual). In the simple
 * script, `simpleWordCount` is the number of words of the verse in that script.
 *
 * The voice is followed on the Uthmani words. Where the simple spelling writes one of them as two
 * (61 verses), the two words shown take the look of the word they spell, by the correspondence the
 * reciter's light uses (`shownWordCut`, `shownWordLooks`, rule 8, D147). Where that
 * correspondence does not hold, the whole verse keeps one look, as before D147: rather no word by
 * word than the light on the wrong word.
 */
export function verseLook(
  track: readonly TrackWord[],
  state: FollowState,
  ref: VerseRef,
  script: ReaderScript,
  simpleWordCount: number,
): VerseLook | null {
  const first = track.findIndex((word) => word.surah === ref.surah && word.verse === ref.verse);
  if (first === -1) return null;
  let last = first;
  while (track[last + 1]?.surah === ref.surah && track[last + 1]?.verse === ref.verse) last += 1;
  const looks: FollowedWordLook[] = [];
  for (let index = first; index <= last; index += 1) looks.push(lookAt(index, state));
  if (looks.every((look) => look === 'upcoming')) return null;
  if (script === 'uthmani' || simpleWordCount === looks.length) return { kind: 'words', looks };
  const shown = shownWordLooks(looks, simpleWordCount, shownWordCut(ref, script));
  if (shown !== null) return { kind: 'words', looks: shown };
  const look = looks.includes('reread')
    ? 'reread'
    : looks.includes('current') || looks.includes('upcoming')
      ? 'current'
      : 'read';
  return { kind: 'verse', look };
}

/**
 * The pages whose every word the voice recited in this following: the track holds the page from
 * its first verse, and the recitation went past its last word. A page the following started in
 * the middle of is not one of them (its first lines were not recited).
 */
export function pagesFollowedByVoice(
  track: readonly TrackWord[],
  state: FollowState,
): readonly number[] {
  const pages: number[] = [];
  let index = 0;
  while (index < track.length) {
    const page = track[index]!.page;
    let end = index;
    while (track[end + 1]?.page === page) end += 1;
    const pageStart = quranStructure.firstVerseOfPage(page);
    const trackStart = track[0]!;
    // Only the first page of the track can begin in its middle.
    const startsAtPageStart =
      index > 0 || (pageStart.surah === trackStart.surah && pageStart.verse === trackStart.verse);
    if (startsAtPageStart && state.next > end) pages.push(page);
    index = end + 1;
  }
  return pages;
}

export interface FollowScrollInput {
  /** Where the paragraph of the current verse lies in the scroll's content, and its height. */
  readonly paragraphTop: number;
  readonly paragraphHeight: number;
  /** The line height of the text, before the person's text size: lines are counted with it. */
  readonly lineHeight: number;
  /** Characters of the paragraph before the current word, and in all. */
  readonly charsBefore: number;
  readonly totalChars: number;
  readonly viewportHeight: number;
}

/**
 * The scroll offset that puts the line of the current word at the reading line. A word's place
 * inside a paragraph cannot be measured; justified lines hold about the same number of
 * characters, so the share of characters before the word gives its line. Never above the top.
 */
export function followScrollOffset({
  paragraphTop,
  paragraphHeight,
  lineHeight,
  charsBefore,
  totalChars,
  viewportHeight,
}: FollowScrollInput): number {
  const lines = Math.max(1, Math.round(paragraphHeight / lineHeight));
  const share = totalChars > 0 ? Math.min(1, Math.max(0, charsBefore / totalChars)) : 0;
  const line = Math.min(lines - 1, Math.floor(share * lines));
  const lineTop = paragraphTop + (line * paragraphHeight) / lines;
  return Math.max(0, lineTop - READER_CONFIG.readingLineRatio * viewportHeight);
}

/**
 * Where a recitation starts: the first verse, on the page being read, of the surah under the
 * reading line (a verse's own place inside a paragraph cannot be measured, so the following starts
 * at the beginning of that part of the page).
 */
export function followStartVerse(page: number, surah: number): VerseRef {
  const first = quranStructure.firstVerseOfPage(page);
  if (surah === first.surah) return first;
  const last = quranStructure.lastVerseOfPage(page);
  if (surah > first.surah && surah <= last.surah) return { surah, verse: 1 };
  return first;
}

/** What a recitation leaves once it ends (D91, ui-award « Récitation terminée »). */
export interface RecitationRecap {
  /** The words recited right: every word passed, less the words to say again. */
  readonly wordsSaid: number;
  /** The words that had to be said again, in reading order, each once. */
  readonly toReview: readonly TrackWord[];
  /** How long the microphone listened, in whole minutes, at least one. */
  readonly minutes: number;
}

const MINUTE_MS = 60_000;

/**
 * The recap of a recitation: null when no word was recited (a start, then nothing heard). A word
 * once marked to say again stays to review even if it was then said right: the recap is where it
 * can be practised. `missed` holds track indexes, in the order they were marked.
 */
export function recitationRecap(
  track: readonly TrackWord[],
  state: Pick<FollowState, 'next'>,
  missed: Iterable<number>,
  listenedMs: number,
): RecitationRecap | null {
  const passed = Math.min(state.next, track.length);
  if (passed <= 0) return null;
  const indexes = [...new Set(missed)]
    .filter((index) => index >= 0 && index < track.length)
    .sort((a, b) => a - b);
  const missedPassed = indexes.filter((index) => index < passed).length;
  return {
    wordsSaid: passed - missedPassed,
    toReview: indexes.map((index) => track[index]!),
    minutes: Math.max(1, Math.round(Math.max(0, listenedMs) / MINUTE_MS)),
  };
}
