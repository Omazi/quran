/**
 * What the sky is doing near sunrise and sunset, for the line above the home title (award review
 * of 27 November 2026, approved by the owner on 28 November: « Le soleil se couche dans 36 min »).
 * It comes from the same real sun as the drawn sky (`solarDayOn`), so the line never says
 * something the sky does not show. Pure: the moment and the place are parameters.
 */

import { SUN_CONFIG } from './config';
import { assertInstant, solarDateAt, solarDayOn, type GeoPosition } from './solar-day';

/**
 * The sun rises or sets within the hour (`minutes` from 1 to `noticeBeforeMinutes`, rounded up),
 * or has just done so.
 */
export type SunNotice =
  | { readonly kind: 'sunrise-soon'; readonly minutes: number }
  | { readonly kind: 'sunrise-now' }
  | { readonly kind: 'sunset-soon'; readonly minutes: number }
  | { readonly kind: 'sunset-now' };

const MINUTE_MS = 60_000;

/** The notice around one sunrise or sunset, or null when the moment is outside its window. */
function around(
  instant: number,
  event: number | null,
  soon: 'sunrise-soon' | 'sunset-soon',
  now: 'sunrise-now' | 'sunset-now',
): SunNotice | null {
  if (event === null) return null;
  const before = event - instant;
  if (before > 0 && before <= SUN_CONFIG.noticeBeforeMinutes * MINUTE_MS) {
    return { kind: soon, minutes: Math.max(1, Math.ceil(before / MINUTE_MS)) };
  }
  if (before <= 0 && -before < SUN_CONFIG.noticeAfterMinutes * MINUTE_MS) return { kind: now };
  return null;
}

/**
 * The notice at a moment and a place: within the hour before sunrise or sunset, the minutes left;
 * for half an hour after, that it has happened; otherwise null (the screen shows the date). A day
 * without sunrise or sunset (polar day or night) has no notice.
 */
export function sunNoticeAt(instant: number, position: GeoPosition): SunNotice | null {
  assertInstant(instant);
  const day = solarDayOn(solarDateAt(instant, position), position);
  return (
    around(instant, day.sunrise, 'sunrise-soon', 'sunrise-now') ??
    around(instant, day.sunset, 'sunset-soon', 'sunset-now')
  );
}
