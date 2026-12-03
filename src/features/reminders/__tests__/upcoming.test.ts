/**
 * The next notification as the settings and the screen before the alert show it (D100): which
 * one, and when it arrives, said the way a person says it.
 */
import { initI18n } from '@/i18n';
import type { NotificationToSchedule } from '@/data/notifications';

import { formatReminderTime, nextNotification, whenItArrives } from '../upcoming';

beforeAll(() => initI18n('fr'));

const NOW = new Date(2026, 11, 2, 9, 0); // Wednesday 2 December 2026, 09:00

function notification(id: string, date: Date): NotificationToSchedule {
  return {
    id,
    date,
    title: 'Un Livre béni, pour méditer',
    body: 'Encore 2 pages aujourd’hui. Reprends Yusuf, page 245.',
    target: 'resume',
    signature: 's',
    level: 'active',
    category: 'readingReminder',
  };
}

describe('the time of a reminder', () => {
  it('is written as each language writes it, in Latin digits', () => {
    const evening = new Date(2026, 11, 2, 20, 30);
    expect(formatReminderTime(evening, 'fr')).toBe('20:30');
    expect(formatReminderTime(evening, 'ar')).toBe('20:30');
    expect(formatReminderTime(evening, 'en')).toMatch(/^8:30\sPM$/);
  });
});

describe('when it arrives', () => {
  it('tonight, today, tomorrow, or the day of the week', () => {
    expect(whenItArrives(new Date(2026, 11, 2, 20, 30), NOW, 'fr')).toBe('Ce soir à 20:30');
    expect(whenItArrives(new Date(2026, 11, 2, 12, 0), NOW, 'fr')).toBe('Aujourd’hui à 12:00');
    expect(whenItArrives(new Date(2026, 11, 3, 20, 30), NOW, 'fr')).toBe('Demain à 20:30');
    expect(whenItArrives(new Date(2026, 11, 4, 9, 0), NOW, 'fr')).toBe('Vendredi à 09:00');
    expect(whenItArrives(new Date(2026, 11, 2, 20, 30), NOW, 'en')).toMatch(
      /^Tonight at 8:30\sPM$/,
    );
    expect(whenItArrives(new Date(2026, 11, 2, 20, 30), NOW, 'ar')).toBe('الليلة عند 20:30');
  });
});

describe('the next notification', () => {
  const friday = notification('reminder.2026-12-04.friday', new Date(2026, 11, 4, 9, 0));
  const tonight = notification('reminder.2026-12-02.reading', new Date(2026, 11, 2, 20, 30));
  const past = notification('reminder.2026-12-02.friday', new Date(2026, 11, 2, 8, 0));

  it('is the first still to come, whatever its kind', () => {
    expect(nextNotification([past, tonight, friday], NOW)).toBe(tonight);
  });

  it('can be asked among the reading reminders only', () => {
    const fridayFirst = notification('reminder.2026-12-02.friday', new Date(2026, 11, 2, 10, 0));
    expect(nextNotification([fridayFirst, tonight], NOW, 'reading')).toBe(tonight);
  });

  it('is null when none is to come', () => {
    expect(nextNotification([past], NOW)).toBeNull();
  });
});
