import {
  DOWNLOAD_DEFAULTS,
  LISTENING_DEFAULTS,
  RETAINED_RECITERS,
  isPlaybackSpeed,
  isStopChoice,
  type PlaybackSpeed,
  type ReciterId,
  type StopChoice,
} from '@/domain/audio';

/** What the person chose for listening, kept on the phone. */
export interface RecitationPreferences {
  /** The reciter last chosen; null until the first choice (the reader then opens the reciters). */
  readonly reciterId: ReciterId | null;
  readonly speed: PlaybackSpeed;
  readonly stopAt: StopChoice;
  /** Downloads wait for Wi-Fi (rule 10), on by default. */
  readonly wifiOnly: boolean;
}

export const DEFAULT_RECITATION_PREFERENCES: RecitationPreferences = {
  reciterId: null,
  speed: LISTENING_DEFAULTS.speed,
  stopAt: LISTENING_DEFAULTS.stopAt,
  wifiOnly: DOWNLOAD_DEFAULTS.wifiOnly,
};

export const RECITATION_PREFERENCES_KEY = 'recitations.preferences.v1';

const isReciterId = (value: unknown): value is ReciterId =>
  RETAINED_RECITERS.some((reciter) => reciter.id === value);

/**
 * Reads what was kept. Kept or discarded as a whole, like the settings of the app: a single wrong
 * field means the text was not written by this app, and the defaults are used.
 */
export function parseRecitationPreferences(text: string | null): RecitationPreferences {
  if (text === null) return DEFAULT_RECITATION_PREFERENCES;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return DEFAULT_RECITATION_PREFERENCES;
  }
  if (typeof raw !== 'object' || raw === null) return DEFAULT_RECITATION_PREFERENCES;
  const { reciterId, speed, stopAt, wifiOnly } = raw as Record<string, unknown>;
  if (
    !(reciterId === null || isReciterId(reciterId)) ||
    !isPlaybackSpeed(speed) ||
    !isStopChoice(stopAt) ||
    typeof wifiOnly !== 'boolean'
  ) {
    return DEFAULT_RECITATION_PREFERENCES;
  }
  return { reciterId, speed, stopAt, wifiOnly };
}

export function serializeRecitationPreferences(preferences: RecitationPreferences): string {
  return JSON.stringify(preferences);
}
