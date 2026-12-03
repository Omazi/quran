/**
 * The silence around the prayers (D100; gen/notifications/recommandation.md, section 5): five
 * moments of each day estimated from the sun of the phone's time zone, without the location
 * (D51), each widened by a margin. Nothing here is shown: the app never writes a prayer time.
 *
 * What it is worth: an estimate. The zone gives a reference city (Paris for all of metropolitan
 * France: 20 minutes of sun apart from Brest), hence the margin; one zone over a wide country
 * (China) gives a wrong sun; the afternoon prayer depends on the length of shadows and is placed
 * halfway between noon and sunset. A moment the sun does not give that day (a summer night that
 * never gets 18° dark) is left out, never guessed.
 */
import type { LocalDate } from '@/domain/shared/local-date';
import { placeOfTimeZone, solarDayOn, sunCrossingsOn } from '@/domain/sun';

import { isFriday } from './calendar';
import { REMINDERS_CONFIG } from './config';
import type { PrayerQuietClock, QuietHours, TimeOfDay } from './types';

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

/** Minutes since midnight of an instant on a fixed UTC offset. */
function minutesAtOffset(instant: number, utcOffsetMinutes: number): number {
  const local = Math.floor(instant / MINUTE_MS) + utcOffsetMinutes;
  return ((local % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/**
 * Minutes since midnight of an instant on the clock of a time zone, summer time included. A zone
 * the engine does not know falls back on the offset, as the place does (`placeOfTimeZone`).
 */
function minutesOnClock(instant: number, clock: PrayerQuietClock): number {
  if (clock.timeZone === null) return minutesAtOffset(instant, clock.utcOffsetMinutes);
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: clock.timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(instant));
  } catch {
    return minutesAtOffset(instant, clock.utcOffsetMinutes);
  }
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return (value('hour') * MINUTES_PER_HOUR + value('minute')) % MINUTES_PER_DAY;
}

function timeOf(minutes: number): TimeOfDay {
  const wrapped = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return { hour: Math.floor(wrapped / MINUTES_PER_HOUR), minute: wrapped % MINUTES_PER_HOUR };
}

/**
 * The quiet moments of a date, earliest first: dawn (18° under the horizon), noon, midway between
 * noon and sunset, sunset, nightfall (18° under the horizon). Each goes from `marginMinutes` before
 * its start to `marginMinutes` after the prayer it leaves room for; on a Friday the noon one leaves
 * room for the Friday prayer. A moment may span midnight, like the night.
 *
 * Throws a RangeError for an offset no clock has, or a date that does not exist.
 */
export function prayerQuietPeriods(
  date: LocalDate,
  clock: PrayerQuietClock,
): readonly QuietHours[] {
  const place = placeOfTimeZone(clock.timeZone, clock.utcOffsetMinutes);
  const config = REMINDERS_CONFIG.prayerQuiet;
  const sun = solarDayOn(date, place);
  const deep = sunCrossingsOn(date, place, config.deepTwilightZenith);
  const noon = sun.solarNoon;
  const afternoon = sun.sunset === null ? null : noon + (sun.sunset - noon) / 2;

  const starts: { instant: number | null; prayerMinutes: number }[] = [
    { instant: deep.morning, prayerMinutes: config.prayerMinutes },
    {
      instant: noon,
      prayerMinutes: isFriday(date) ? config.fridayPrayerMinutes : config.prayerMinutes,
    },
    { instant: afternoon, prayerMinutes: config.prayerMinutes },
    { instant: sun.sunset, prayerMinutes: config.prayerMinutes },
    { instant: deep.evening, prayerMinutes: config.prayerMinutes },
  ];
  const periods: QuietHours[] = [];
  for (const { instant, prayerMinutes } of starts) {
    if (instant === null) continue;
    const start = minutesOnClock(instant, clock);
    periods.push({
      from: timeOf(start - config.marginMinutes),
      to: timeOf(start + prayerMinutes + config.marginMinutes),
    });
  }
  return periods;
}
