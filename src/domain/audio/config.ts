/**
 * The settings of listening to a reciter (docs/specs/recitations.md, D102), in one place.
 */

/** Where EveryAyah keeps its recordings, one folder per recitation (rule 3). */
export const EVERYAYAH_BASE_URL = 'https://everyayah.com/data';
export const EVERYAYAH_SITE_URL = 'https://everyayah.com';

/** Digits of the surah and of the verse in a file name: 018010.mp3 is 18:10. */
export const FILE_NAME_DIGITS = 3;
export const RECORDING_EXTENSION = '.mp3';

/** Surah 1 opens with the basmala as its verse 1; surah 9 has none (rule 4). */
export const SURAHS_WITHOUT_BASMALA_BEFORE: readonly number[] = [1, 9];
/** The recording played as the basmala before a surah. */
export const BASMALA_RECORDING = { surah: 1, verse: 1 } as const;

/** The choices of the sheet "Répéter pour mémoriser" (mockup `repeat`, rule 6). */
export const REPEAT_CHOICES = {
  timesPerVerse: [1, 3, 5, 10],
  passes: [1, 2, 3, 'endless'],
} as const;
export const MAX_TIMES_PER_VERSE = 10;
export const MAX_PASSES = 3;
/** "Un silence de la durée du verset, après chaque écoute." */
export const SAY_BACK_SILENCE_FACTOR = 1;
export const SAY_BACK_DEFAULT = true;

/** Folder of the downloaded recordings, inside the app's private storage (rule 9). */
export const RECITATIONS_FOLDER = 'recitations';

export const DOWNLOAD_DEFAULTS = { wifiOnly: true } as const;

/** Free space a download must leave on the phone (rule 12): 200 MB. */
export const DOWNLOAD_FREE_SPACE_RESERVE_BYTES = 200 * 1024 * 1024;

/** Version of the compact timing files written by tools/recitation-timings (rule 7). */
export const TIMING_FILE_FORMAT = 1;
/** Numbers per segment in a compact file: first word, last word, gap, length. */
export const TIMING_SEGMENT_SIZE = 4;

/**
 * Where listening started from the reader stops (the setting « Arrêter » of the player, rule 16):
 * at the end of the page, of the surah, or never (the end of the Quran).
 */
export const STOP_CHOICES = ['page', 'surah', 'never'] as const;

/** The speeds of the voice (the setting « Vitesse », rule 17): slower, normal, faster. */
export const PLAYBACK_SPEEDS = [0.75, 1, 1.25] as const;

export const LISTENING_DEFAULTS = { stopAt: 'surah', speed: 1 } as const;

/** The last verse of the Quran: listening without a stop ends there. */
export const LAST_VERSE = { surah: 114, verse: 6 } as const;
