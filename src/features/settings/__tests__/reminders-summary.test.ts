/**
 * The value of the « Notifications » row (D110; audit A to Z, « Notifications : Chaque soir à
 * 20:30 »): what the reminders will do, said in a few words.
 */
import { DEFAULT_REMINDERS } from '@/store';

import { remindersSummary } from '../reminders-summary';

const at = (hour: number, minute = 0) => ({ hour, minute });

describe('the summary of the reminders', () => {
  it('says the evening, the morning or the day of the daily reminder, with its time', () => {
    expect(remindersSummary({ ...DEFAULT_REMINDERS, notice: null })).toEqual({
      key: 'notifications.summary.evening',
      time: at(20, 30),
    });
    expect(remindersSummary({ ...DEFAULT_REMINDERS, dailyTime: at(6, 45), notice: null })).toEqual({
      key: 'notifications.summary.morning',
      time: at(6, 45),
    });
    expect(remindersSummary({ ...DEFAULT_REMINDERS, dailyTime: at(14), notice: null })).toEqual({
      key: 'notifications.summary.day',
      time: at(14),
    });
    expect(remindersSummary({ ...DEFAULT_REMINDERS, dailyTime: at(18), notice: null }).key).toBe(
      'notifications.summary.evening',
    );
    expect(remindersSummary({ ...DEFAULT_REMINDERS, dailyTime: at(12), notice: null }).key).toBe(
      'notifications.summary.day',
    );
  });

  it('counts the garden’s reminder as a daily one: it shares its time', () => {
    expect(remindersSummary({ ...DEFAULT_REMINDERS, dailyEnabled: false, notice: null }).key).toBe(
      'notifications.summary.evening',
    );
  });

  it('says Friday alone, with its own time, when it is the only reminder', () => {
    expect(
      remindersSummary({
        ...DEFAULT_REMINDERS,
        dailyEnabled: false,
        thirstyGardenEnabled: false,
        notice: null,
      }),
    ).toEqual({ key: 'notifications.summary.friday', time: at(9) });
  });

  it('says none when every reminder is off, and blocked when the phone blocks them', () => {
    expect(remindersSummary({ ...DEFAULT_REMINDERS, notice: 'none-enabled' })).toEqual({
      key: 'notifications.summary.none',
      time: null,
    });
    expect(remindersSummary({ ...DEFAULT_REMINDERS, notice: 'denied' })).toEqual({
      key: 'notifications.summary.blocked',
      time: null,
    });
  });
});
