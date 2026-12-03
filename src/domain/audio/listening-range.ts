import type { QuranStructure, VerseRef } from '../quran';

import { LAST_VERSE, PLAYBACK_SPEEDS, STOP_CHOICES } from './config';

export type StopChoice = (typeof STOP_CHOICES)[number];
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export function isStopChoice(value: unknown): value is StopChoice {
  return STOP_CHOICES.some((choice) => choice === value);
}

export function isPlaybackSpeed(value: unknown): value is PlaybackSpeed {
  return PLAYBACK_SPEEDS.some((speed) => speed === value);
}

export function assertPlaybackSpeed(value: number): asserts value is PlaybackSpeed {
  if (!isPlaybackSpeed(value)) {
    throw new RangeError(`Invalid speed: ${value} (expected one of ${PLAYBACK_SPEEDS.join(', ')})`);
  }
}

/** The part of the mushaf's structure the range needs. */
export type ListeningPlaces = Pick<
  QuranStructure,
  'assertVerse' | 'pageOfVerse' | 'lastVerseOfPage' | 'surah'
>;

/**
 * The verses listened to from `start` until the stop chosen (rule 16): the end of its page, the
 * end of its surah, or the last verse of the Quran.
 */
export function listeningRange(
  start: VerseRef,
  stopAt: StopChoice,
  places: ListeningPlaces,
): { readonly from: VerseRef; readonly to: VerseRef } {
  places.assertVerse(start);
  switch (stopAt) {
    case 'page':
      return { from: start, to: places.lastVerseOfPage(places.pageOfVerse(start)) };
    case 'surah':
      return {
        from: start,
        to: { surah: start.surah, verse: places.surah(start.surah).verseCount },
      };
    case 'never':
      return { from: start, to: LAST_VERSE };
  }
}
