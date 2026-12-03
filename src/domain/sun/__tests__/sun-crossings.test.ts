/**
 * When the sun crosses any altitude (the reminders' estimate of the prayers asks for 18° under
 * the horizon, D100). The same crossing as the civil twilight of `solarDayOn`, at another depth.
 */
import { parseLocalDate } from '@/domain/shared/local-date';

import { solarDayOn, sunCrossingsOn, SUN_CONFIG, type GeoPosition } from '../index';

const PARIS: GeoPosition = { latitude: 48.87, longitude: 2.33 };
const MECCA: GeoPosition = { latitude: 21.42, longitude: 39.83 };
/** 18° under the horizon. */
const DEEP_TWILIGHT_ZENITH = 108;

describe('sunCrossingsOn', () => {
  it('at the civil depth, gives the civil dawn and dusk of solarDayOn', () => {
    const date = parseLocalDate('2026-12-02');
    const day = solarDayOn(date, PARIS);
    const crossings = sunCrossingsOn(date, PARIS, SUN_CONFIG.civilZenithDegrees);
    expect(crossings).toEqual({
      passage: 'rises-and-sets',
      morning: day.civilDawn,
      evening: day.civilDusk,
    });
  });

  it('18° under the horizon comes before the civil dawn and after the civil dusk', () => {
    const date = parseLocalDate('2026-12-02');
    const day = solarDayOn(date, MECCA);
    const deep = sunCrossingsOn(date, MECCA, DEEP_TWILIGHT_ZENITH);
    expect(deep.passage).toBe('rises-and-sets');
    expect(deep.morning).toBeLessThan(day.civilDawn ?? 0);
    expect(deep.evening).toBeGreaterThan(day.civilDusk ?? 0);
  });

  it('in a Paris summer the sun never goes 18° under the horizon: no crossing, never a wrong hour', () => {
    const crossings = sunCrossingsOn(parseLocalDate('2026-06-21'), PARIS, DEEP_TWILIGHT_ZENITH);
    expect(crossings).toEqual({ passage: 'always-up', morning: null, evening: null });
  });

  it('refuses a zenith that is not a number of degrees from 0 to 180', () => {
    const date = parseLocalDate('2026-12-02');
    expect(() => sunCrossingsOn(date, PARIS, Number.NaN)).toThrow(RangeError);
    expect(() => sunCrossingsOn(date, PARIS, 181)).toThrow(RangeError);
  });
});
