import {
  DEFAULT_REMINDERS_CHOICES,
  READING_MOMENTS,
  readingMomentAt,
  readingMomentTime,
  remindersForReadingMoment,
} from '../index';

describe('reading moments', () => {
  it('maps each moment to its fixed local time', () => {
    expect(readingMomentTime('after-fajr')).toEqual({ hour: 7, minute: 0 });
    expect(readingMomentTime('midday')).toEqual({ hour: 12, minute: 30 });
    // « Le soir » is 20:30, after dinner (owner, 5 December 2026, D113).
    expect(readingMomentTime('evening')).toEqual({ hour: 20, minute: 30 });
    expect(readingMomentTime('before-sleep')).toEqual({ hour: 21, minute: 30 });
  });

  it('lists the four moments in the order of the day', () => {
    expect(READING_MOMENTS).toEqual(['after-fajr', 'midday', 'evening', 'before-sleep']);
  });

  it('finds the moment back from its time, and null for a time chosen by hand', () => {
    expect(readingMomentAt({ hour: 20, minute: 30 })).toBe('evening');
    expect(readingMomentAt({ hour: 19, minute: 0 })).toBeNull();
  });

  it('refuses an unknown moment', () => {
    expect(() => readingMomentTime('noon' as never)).toThrow(TypeError);
  });
});

describe('remindersForReadingMoment', () => {
  it('turns the daily reminder on at the moment, Friday Al-Kahf and the thirsty garden on', () => {
    expect(remindersForReadingMoment('midday')).toEqual({
      dailyEnabled: true,
      dailyTime: { hour: 12, minute: 30 },
      fridayKahfEnabled: true,
      thirstyGardenEnabled: true,
    });
  });

  it('lets the person switch Friday Al-Kahf and the thirsty garden off', () => {
    const change = remindersForReadingMoment('evening', {
      daily: true,
      fridayKahf: false,
      thirstyGarden: false,
    });
    expect(change.fridayKahfEnabled).toBe(false);
    expect(change.thirstyGardenEnabled).toBe(false);
    expect(change.dailyEnabled).toBe(true);
  });

  it('switches the daily reminder off when « Me le rappeler » is off, its time still the moment’s (D113)', () => {
    const change = remindersForReadingMoment('evening', {
      daily: false,
      fridayKahf: true,
      thirstyGarden: true,
    });
    expect(change.dailyEnabled).toBe(false);
    expect(change.dailyTime).toEqual({ hour: 20, minute: 30 });
  });

  it('proposes the daily reminder and both optional ones by default', () => {
    expect(DEFAULT_REMINDERS_CHOICES).toEqual({
      daily: true,
      fridayKahf: true,
      thirstyGarden: true,
    });
  });
});
