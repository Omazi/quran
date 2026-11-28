import { parseLocalDate } from '../../shared/local-date';
import { SUN_CONFIG, solarDayOn, sunNoticeAt, type GeoPosition } from '../index';

const MINUTE_MS = 60_000;

const PARIS: GeoPosition = { latitude: 48.87, longitude: 2.33 };
const LONGYEARBYEN: GeoPosition = { latitude: 78, longitude: 16 };

/** Paris, 26 November 2026: the real sunrise and sunset, as the module computes them. */
const day = solarDayOn(parseLocalDate('2026-11-26'), PARIS);
const sunrise = day.sunrise ?? Number.NaN;
const sunset = day.sunset ?? Number.NaN;

describe('sunNoticeAt (the line above the home title, near sunrise and sunset)', () => {
  it('counts the minutes to the sunset in the hour before it', () => {
    expect(sunNoticeAt(sunset - 36 * MINUTE_MS, PARIS)).toEqual({
      kind: 'sunset-soon',
      minutes: 36,
    });
    expect(sunNoticeAt(sunset - SUN_CONFIG.noticeBeforeMinutes * MINUTE_MS, PARIS)).toEqual({
      kind: 'sunset-soon',
      minutes: SUN_CONFIG.noticeBeforeMinutes,
    });
  });

  it('rounds a part of a minute up, and never says "in 0 minutes"', () => {
    expect(sunNoticeAt(sunset - 90_000, PARIS)).toEqual({ kind: 'sunset-soon', minutes: 2 });
    expect(sunNoticeAt(sunset - 1_000, PARIS)).toEqual({ kind: 'sunset-soon', minutes: 1 });
  });

  it('says the sun has just set for a while after the sunset', () => {
    expect(sunNoticeAt(sunset, PARIS)).toEqual({ kind: 'sunset-now' });
    expect(sunNoticeAt(sunset + (SUN_CONFIG.noticeAfterMinutes * MINUTE_MS - 1), PARIS)).toEqual({
      kind: 'sunset-now',
    });
    expect(sunNoticeAt(sunset + SUN_CONFIG.noticeAfterMinutes * MINUTE_MS, PARIS)).toBeNull();
  });

  it('does the same around the sunrise', () => {
    expect(sunNoticeAt(sunrise - 12 * MINUTE_MS, PARIS)).toEqual({
      kind: 'sunrise-soon',
      minutes: 12,
    });
    expect(sunNoticeAt(sunrise + 5 * MINUTE_MS, PARIS)).toEqual({ kind: 'sunrise-now' });
  });

  it('says nothing the rest of the day: the date is shown', () => {
    expect(
      sunNoticeAt(sunset - (SUN_CONFIG.noticeBeforeMinutes + 1) * MINUTE_MS, PARIS),
    ).toBeNull();
    expect(sunNoticeAt(day.solarNoon, PARIS)).toBeNull();
  });

  it('says nothing where the sun does not rise or set that day (polar night)', () => {
    const polar = solarDayOn(parseLocalDate('2026-12-21'), LONGYEARBYEN);
    expect(polar.sun).toBe('always-down');
    expect(sunNoticeAt(polar.solarNoon, LONGYEARBYEN)).toBeNull();
  });

  it('rejects a moment that is not a number', () => {
    expect(() => sunNoticeAt(Number.NaN, PARIS)).toThrow(RangeError);
  });
});
