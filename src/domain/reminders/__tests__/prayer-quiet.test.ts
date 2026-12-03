/**
 * The silence around the prayers (D100; gen/notifications/recommandation.md, section 5): five
 * moments estimated from the sun of the phone's time zone, without the location, each with half
 * an hour of margin. A reminder that falls in one waits for its end. Nothing is ever shown.
 */
import { parseLocalDate } from '@/domain/shared/local-date';
import { placeOfTimeZone, solarDayOn, sunCrossingsOn } from '@/domain/sun';

import { planReminders, prayerQuietPeriods, REMINDERS_CONFIG, type QuietHours } from '../index';
import {
  ALL_REMINDERS_ON,
  at,
  DAILY_REMINDER_ONLY,
  day,
  FRIDAY_REMINDER_ONLY,
  remindersInput,
} from '../test-support/reminders-test-kit';

const PARIS = { timeZone: 'Europe/Paris', utcOffsetMinutes: 60 } as const;
/** A Wednesday of winter, and a Friday. */
const WEDNESDAY = parseLocalDate('2026-12-02');
const FRIDAY = parseLocalDate('2026-12-04');

/** Minutes since midnight of an instant on the clock of Paris. */
function parisMinutes(instant: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return value('hour') * 60 + value('minute');
}

function minutes({ hour, minute }: { hour: number; minute: number }): number {
  return hour * 60 + minute;
}

function length(period: QuietHours): number {
  return (minutes(period.to) - minutes(period.from) + 24 * 60) % (24 * 60);
}

const { marginMinutes, prayerMinutes, fridayPrayerMinutes } = REMINDERS_CONFIG.prayerQuiet;

describe('the five moments, from the sun of the time zone', () => {
  const place = placeOfTimeZone('Europe/Paris', 60);
  const sun = solarDayOn(WEDNESDAY, place);
  const deep = sunCrossingsOn(WEDNESDAY, place, REMINDERS_CONFIG.prayerQuiet.deepTwilightZenith);
  const periods = prayerQuietPeriods(WEDNESDAY, PARIS);

  it('a winter day in Paris has five, each with half an hour of margin on both sides', () => {
    expect(periods).toHaveLength(5);
    for (const period of periods) expect(length(period)).toBe(marginMinutes * 2 + prayerMinutes);
  });

  it('they start half an hour before: dawn, noon, mid-afternoon, sunset and nightfall', () => {
    const noon = sun.solarNoon;
    const sunset = sun.sunset ?? 0;
    const starts = [deep.morning ?? 0, noon, noon + (sunset - noon) / 2, sunset, deep.evening ?? 0];
    expect(periods.map((period) => minutes(period.from))).toEqual(
      starts.map((instant) => Math.floor(parisMinutes(instant)) - marginMinutes),
    );
  });

  it('on a Friday, the noon moment is wider (the Friday prayer)', () => {
    const fridayPeriods = prayerQuietPeriods(FRIDAY, PARIS);
    expect(fridayPeriods.map(length)).toEqual([
      marginMinutes * 2 + prayerMinutes,
      marginMinutes * 2 + fridayPrayerMinutes,
      marginMinutes * 2 + prayerMinutes,
      marginMinutes * 2 + prayerMinutes,
      marginMinutes * 2 + prayerMinutes,
    ]);
  });

  it('when the night never gets 18° dark (Paris in June), dawn and nightfall are left out', () => {
    expect(prayerQuietPeriods(parseLocalDate('2026-06-21'), PARIS)).toHaveLength(3);
  });

  it('without a time zone, the UTC offset places the sun and gives the clock', () => {
    const fromOffset = prayerQuietPeriods(WEDNESDAY, { timeZone: null, utcOffsetMinutes: 60 });
    expect(fromOffset).toHaveLength(5);
    // The same as a zone that the table does not know.
    expect(
      prayerQuietPeriods(WEDNESDAY, { timeZone: 'Nowhere/Atlantis', utcOffsetMinutes: 60 }),
    ).toEqual(fromOffset);
  });

  it('refuses a clock that is not one: an offset beyond 14 hours', () => {
    expect(() =>
      prayerQuietPeriods(WEDNESDAY, { timeZone: null, utcOffsetMinutes: 15 * 60 }),
    ).toThrow(RangeError);
  });
});

describe('a reminder that falls in a moment waits for its end', () => {
  // 2026-11-27 is the Friday of the kit; its Wednesday before is day(1).
  const wednesday = day(1);
  const [, , , sunset] = prayerQuietPeriods(wednesday, PARIS);

  it('a daily reminder set at sunset arrives at the end of the sunset moment', () => {
    const input = remindersInput({
      settings: { ...DAILY_REMINDER_ONLY, dailyTime: at(17, 0) },
      prayerQuiet: PARIS,
    });
    const reminder = planReminders(input).find((planned) => planned.date === wednesday);
    expect(sunset).toBeDefined();
    expect(minutes(sunset!.from)).toBeLessThanOrEqual(17 * 60);
    expect(reminder?.time).toEqual(sunset!.to);
  });

  it('without the setting, nothing moves', () => {
    const input = remindersInput({
      settings: { ...DAILY_REMINDER_ONLY, dailyTime: at(17, 0) },
      prayerQuiet: null,
    });
    const reminder = planReminders(input).find((planned) => planned.date === wednesday);
    expect(reminder?.time).toEqual(at(17, 0));
  });

  it('every reminder of a plan stays outside every moment of its day and outside the night', () => {
    const night = { from: at(22, 0), to: at(7, 0) };
    for (const hour of [5, 7, 8, 12, 13, 15, 16, 17, 18, 19, 20, 21]) {
      const plan = planReminders(
        remindersInput({
          settings: {
            ...ALL_REMINDERS_ON,
            dailyTime: at(hour, 10),
            fridayTime: at(hour, 40),
            quietHours: night,
          },
          prayerQuiet: PARIS,
        }),
      );
      for (const reminder of plan) {
        const time = minutes(reminder.time);
        for (const period of [...prayerQuietPeriods(reminder.date, PARIS), night]) {
          const from = minutes(period.from);
          const to = minutes(period.to);
          const inside = from <= to ? time >= from && time < to : time >= from || time < to;
          expect(inside).toBe(false);
        }
      }
    }
  });

  it('a Friday reminder set at noon waits for the end of the Friday prayer', () => {
    const friday = day(3);
    const [, noon] = prayerQuietPeriods(friday, PARIS);
    const plan = planReminders(
      remindersInput({
        settings: { ...FRIDAY_REMINDER_ONLY, fridayTime: at(12, 50) },
        prayerQuiet: PARIS,
      }),
    );
    expect(plan.find((reminder) => reminder.date === friday)?.time).toEqual(noon!.to);
  });
});
