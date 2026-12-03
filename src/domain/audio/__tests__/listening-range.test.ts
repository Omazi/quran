import { createQuranStructure } from '@/domain/quran';

import {
  LISTENING_DEFAULTS,
  PLAYBACK_SPEEDS,
  STOP_CHOICES,
  assertPlaybackSpeed,
  isPlaybackSpeed,
  isStopChoice,
  listeningRange,
} from '..';

// The real structure of the mushaf, as the app builds it.
const structure = createQuranStructure(require('../../../../assets/data/structure.json'));

describe('rule 16 — where listening stops (the setting « Arrêter » of the player)', () => {
  it('offers the end of the page, of the surah, or no stop; the end of the surah by default', () => {
    expect(STOP_CHOICES).toEqual(['page', 'surah', 'never']);
    expect(LISTENING_DEFAULTS.stopAt).toBe('surah');
  });

  it('stops at the last verse of the surah', () => {
    expect(listeningRange({ surah: 12, verse: 80 }, 'surah', structure)).toEqual({
      from: { surah: 12, verse: 80 },
      to: { surah: 12, verse: 111 },
    });
  });

  it('stops at the last verse of the page the listening starts on', () => {
    const start = structure.firstVerseOfPage(245);
    expect(listeningRange(start, 'page', structure)).toEqual({
      from: start,
      to: structure.lastVerseOfPage(245),
    });
  });

  it('without a stop, goes on to the last verse of the Quran', () => {
    expect(listeningRange({ surah: 113, verse: 2 }, 'never', structure).to).toEqual({
      surah: 114,
      verse: 6,
    });
  });

  it('refuses a verse that does not exist', () => {
    expect(() => listeningRange({ surah: 12, verse: 112 }, 'surah', structure)).toThrow(RangeError);
  });

  it('recognises its choices and nothing else', () => {
    expect(STOP_CHOICES.every(isStopChoice)).toBe(true);
    expect(isStopChoice('juz')).toBe(false);
    expect(isStopChoice(null)).toBe(false);
  });
});

describe('rule 17 — the speed of the voice', () => {
  it('offers a slower, the normal and a faster speed; normal by default', () => {
    expect(PLAYBACK_SPEEDS).toEqual([0.75, 1, 1.25]);
    expect(LISTENING_DEFAULTS.speed).toBe(1);
  });

  it('refuses any other speed', () => {
    expect(isPlaybackSpeed(1.25)).toBe(true);
    expect(isPlaybackSpeed(2)).toBe(false);
    expect(isPlaybackSpeed('1')).toBe(false);
    expect(() => assertPlaybackSpeed(0)).toThrow(RangeError);
  });
});
