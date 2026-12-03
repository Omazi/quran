/**
 * What the system gets with each notification beyond its words (D100, gen/notifications/audit.md
 * section 4): its interruption level (only one sounds a day), its category and actions, and which
 * reminders already shown are taken away.
 */
import {
  buildNotificationSlots,
  NOTIFICATION_CATEGORY_ACTIONS,
  notificationCategoryOf,
  notificationSignature,
  remindersToDismiss,
  targetOfAction,
  type NotificationCategory,
  type ReminderKind,
} from '../index';
import { at, day, planned, TODAY } from '../test-support/reminders-test-kit';

const KAHF_ON = { fridayKahfEnabled: true } as const;
const KAHF_OFF = { fridayKahfEnabled: false } as const;
/** Day 3 of the kit is a Friday; day 1 a Wednesday. */
const FRIDAY = day(3);
const WEDNESDAY = day(1);

describe('interruption level: only one notification sounds a day', () => {
  it('the daily reminder and the garden reminders sound (active)', () => {
    const kinds: ReminderKind[] = [
      'daily-goal',
      'water-stopped',
      'thirsty',
      'wilting',
      'dying',
      'last-chance',
    ];
    const slots = buildNotificationSlots(
      kinds.map((kind) => planned(WEDNESDAY, at(20, 30), kind)),
      KAHF_ON,
    );
    expect(slots.map((slot) => slot.level)).toEqual(kinds.map(() => 'active'));
  });

  it('"dead" and "come-back" arrive without sound: no sound for someone who stopped reading', () => {
    const slots = buildNotificationSlots(
      [planned(WEDNESDAY, at(20, 30), 'dead'), planned(day(8), at(20, 30), 'come-back')],
      KAHF_ON,
    );
    expect(slots.map((slot) => slot.level)).toEqual(['passive', 'passive']);
  });

  it('on a Friday, Al-Kahf sounds and the evening reminder is silent', () => {
    const slots = buildNotificationSlots(
      [planned(FRIDAY, at(9, 0), 'friday-kahf'), planned(FRIDAY, at(20, 30), 'daily-goal')],
      KAHF_ON,
    );
    expect(slots.map((slot) => slot.level)).toEqual(['active', 'passive']);
  });

  it('even once the Friday reminder is past (it is no longer in the plan of today)', () => {
    const slots = buildNotificationSlots([planned(FRIDAY, at(20, 30), 'thirsty')], KAHF_ON);
    expect(slots[0]?.level).toBe('passive');
  });

  it('with Al-Kahf switched off, the Friday evening reminder sounds', () => {
    const slots = buildNotificationSlots([planned(FRIDAY, at(20, 30), 'daily-goal')], KAHF_OFF);
    expect(slots[0]?.level).toBe('active');
  });

  it('the level is part of the signature: a change of level replaces the notification', () => {
    const [active] = buildNotificationSlots([planned(FRIDAY, at(20, 30), 'daily-goal')], KAHF_OFF);
    const [passive] = buildNotificationSlots([planned(FRIDAY, at(20, 30), 'daily-goal')], KAHF_ON);
    expect(notificationSignature(active!, 'fr')).not.toBe(notificationSignature(passive!, 'fr'));
  });
});

describe('categories and their actions', () => {
  it('each kind has its category', () => {
    const expected: Record<ReminderKind, NotificationCategory> = {
      'daily-goal': 'readingReminder',
      'water-stopped': 'gardenReminder',
      thirsty: 'gardenReminder',
      wilting: 'gardenReminder',
      dying: 'gardenReminder',
      'last-chance': 'gardenReminder',
      dead: 'gardenRest',
      'come-back': 'gardenRest',
      'friday-kahf': 'fridayKahf',
    };
    for (const [kind, category] of Object.entries(expected)) {
      expect(notificationCategoryOf(kind as ReminderKind)).toBe(category);
    }
  });

  it('identifiers hold no "-" nor ":", which iOS categories do not take (Expo SDK 58 docs)', () => {
    for (const category of Object.keys(NOTIFICATION_CATEGORY_ACTIONS)) {
      expect(category).not.toMatch(/[-:]/);
    }
  });

  it('the daily reminder offers "read now" and "my garden"; the garden at rest and Friday only reading', () => {
    expect(NOTIFICATION_CATEGORY_ACTIONS).toEqual({
      readingReminder: ['read-now', 'garden'],
      gardenReminder: ['read-page', 'garden'],
      gardenRest: ['read-page'],
      fridayKahf: ['read-kahf'],
    });
  });

  it('every slot carries its category', () => {
    const [slot] = buildNotificationSlots([planned(WEDNESDAY, at(20, 30), 'dead')], KAHF_ON);
    expect(slot?.category).toBe('gardenRest');
  });
});

describe('where an action leads, through the routes of a tap', () => {
  it('reading opens the reader where the person left off, or Al-Kahf on Friday', () => {
    expect(targetOfAction('resume', 'read-now')).toBe('resume');
    expect(targetOfAction('home', 'read-page')).toBe('resume');
    expect(targetOfAction('al-kahf', 'read-kahf')).toBe('al-kahf');
  });

  it('"my garden" opens the home screen', () => {
    expect(targetOfAction('resume', 'garden')).toBe('home');
  });

  it('an unknown action leads nowhere', () => {
    expect(targetOfAction('resume', 'share')).toBeNull();
  });
});

describe('reminders already shown are taken away when the app opens', () => {
  it("every reading reminder shown, and the Friday ones of the days before: yesterday's does not stay under today's", () => {
    const shown = [
      `reminder.${day(-1)}.reading`,
      `reminder.${TODAY}.reading`,
      `reminder.${day(-4)}.friday`,
      `reminder.${TODAY}.friday`,
      'someone-else',
    ];
    expect(remindersToDismiss(shown, TODAY)).toEqual([
      `reminder.${day(-1)}.reading`,
      `reminder.${TODAY}.reading`,
      `reminder.${day(-4)}.friday`,
    ]);
  });
});
