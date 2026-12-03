/**
 * From the plan to what the data layer schedules: stable identifiers, the limit of pending
 * notifications, where a tap leads, and the difference between what is scheduled and what is
 * wanted. Pure, like the rest of the module: it knows no notification system.
 */
import type { LocalDate } from '@/domain/shared/local-date';

import { isFriday } from './calendar';
import { REMINDERS_CONFIG } from './config';
import type { Reminder, ReminderKind, ReminderPlan, ReminderSettings, TimeOfDay } from './types';

/**
 * Where a tap on a notification leads. `resume`: the reader, on the page the person left off.
 * `al-kahf`: the reader, on Al-Kahf. `home`: the home screen, where a dead garden is revived.
 */
export type NotificationTarget = 'resume' | 'al-kahf' | 'home';

const NOTIFICATION_TARGETS: readonly NotificationTarget[] = ['resume', 'al-kahf', 'home'];

/**
 * How a notification interrupts (managing-notifications.md › Integrating with Focus). `active`
 * sounds and lights the screen; `passive` goes quietly to the list. Never "time sensitive" nor
 * "critical": a reminder to read is neither (D100), and any Focus of the phone silences the app.
 */
export type NotificationLevel = 'active' | 'passive';

/**
 * The iOS category of a notification: its actions, and its text when previews are hidden. Without
 * "-" or ":", which categories do not take (Expo SDK 58, `setNotificationCategoryAsync`).
 */
export type NotificationCategory =
  'readingReminder' | 'gardenReminder' | 'gardenRest' | 'fridayKahf';

/**
 * The buttons under a notification, at most two (D100, recommandation.md section 2): read, in the
 * words of the reminder (« Lire maintenant », « Lire une page », « Lire Al-Kahf »), and « Voir mon
 * jardin ». Each opens the app on its screen: an action that does not is not received when the
 * app is closed (Expo SDK 58, `opensAppToForeground`).
 */
export type NotificationAction = 'read-now' | 'read-page' | 'read-kahf' | 'garden';

export const NOTIFICATION_CATEGORY_ACTIONS: Readonly<
  Record<NotificationCategory, readonly NotificationAction[]>
> = Object.freeze({
  readingReminder: Object.freeze(['read-now', 'garden'] as const),
  gardenReminder: Object.freeze(['read-page', 'garden'] as const),
  // The garden is dead or the person stopped: the garden itself is what a tap already opens.
  gardenRest: Object.freeze(['read-page'] as const),
  fridayKahf: Object.freeze(['read-kahf'] as const),
});

const CATEGORY_OF_KIND: Readonly<Record<ReminderKind, NotificationCategory>> = Object.freeze({
  'daily-goal': 'readingReminder',
  'water-stopped': 'gardenReminder',
  thirsty: 'gardenReminder',
  wilting: 'gardenReminder',
  dying: 'gardenReminder',
  'last-chance': 'gardenReminder',
  dead: 'gardenRest',
  'come-back': 'gardenRest',
  'friday-kahf': 'fridayKahf',
});

/** The reminders sent to someone who stopped reading: they never sound (audit.md, defect 8). */
const QUIET_KINDS: readonly ReminderKind[] = ['dead', 'come-back'];

/** One notification to schedule: a reminder of the plan with its identifier and its target. */
export interface NotificationSlot {
  /** Stable: the same day and the same slot always give the same identifier. */
  readonly id: string;
  readonly date: LocalDate;
  readonly time: TimeOfDay;
  readonly kind: ReminderKind;
  readonly target: NotificationTarget;
  readonly level: NotificationLevel;
  readonly category: NotificationCategory;
}

/** What is scheduled, or wanted, as far as the difference is concerned. */
export interface NotificationRef {
  readonly id: string;
  /** What the notification was built from (see `notificationSignature`); null when unknown. */
  readonly signature: string | null;
}

export interface NotificationDiff {
  /** Identifiers to cancel: no longer wanted, or wanted with another signature. Each once. */
  readonly cancel: readonly string[];
  /** Identifiers to schedule: not pending yet, or just cancelled to be replaced. */
  readonly schedule: readonly string[];
}

const IDENTIFIER_PREFIX = 'reminder.';

/**
 * Where the garden reminders send the person. A dead garden is revived from the home screen,
 * which says what happened; every other reminder asks for a page, so it opens the reader.
 */
const TARGET_OF_KIND: Readonly<Record<ReminderKind, NotificationTarget>> = Object.freeze({
  'daily-goal': 'resume',
  'water-stopped': 'resume',
  thirsty: 'resume',
  wilting: 'resume',
  dying: 'resume',
  'last-chance': 'resume',
  dead: 'home',
  'come-back': 'home',
  'friday-kahf': 'al-kahf',
});

/** Whether a value read back from a notification is one of the targets. */
export function isNotificationTarget(value: unknown): value is NotificationTarget {
  return typeof value === 'string' && (NOTIFICATION_TARGETS as readonly string[]).includes(value);
}

export function notificationTargetOf(kind: ReminderKind): NotificationTarget {
  return TARGET_OF_KIND[kind];
}

export function notificationCategoryOf(kind: ReminderKind): NotificationCategory {
  return CATEGORY_OF_KIND[kind];
}

/**
 * Where an action leads, from the target of its notification: reading opens the reader (on Al-Kahf
 * for the Friday reminder), the garden opens the home screen. Null for an action that is not ours.
 */
export function targetOfAction(
  target: NotificationTarget,
  action: string,
): NotificationTarget | null {
  switch (action) {
    case 'read-now':
    case 'read-page':
    case 'read-kahf':
      return target === 'al-kahf' ? 'al-kahf' : 'resume';
    case 'garden':
      return 'home';
    default:
      return null;
  }
}

/**
 * Only one notification sounds a day (D100): the reminders to someone who stopped reading are
 * passive, and so is the reading reminder of a Friday whose Al-Kahf reminder is on, which sounded
 * that morning (whether or not it is still to come).
 */
function levelOf(
  reminder: Reminder,
  { fridayKahfEnabled }: Pick<ReminderSettings, 'fridayKahfEnabled'>,
): NotificationLevel {
  if (QUIET_KINDS.includes(reminder.kind)) return 'passive';
  const isSilentFridayEvening =
    reminder.kind !== 'friday-kahf' && fridayKahfEnabled && isFriday(reminder.date);
  return isSilentFridayEvening ? 'passive' : 'active';
}

/** A day holds one reading reminder and one Friday reminder: the slot tells them apart. */
function identifierOf(reminder: Reminder): string {
  const slot = reminder.kind === 'friday-kahf' ? 'friday' : 'reading';
  return `${IDENTIFIER_PREFIX}${reminder.date}.${slot}`;
}

/** Whether a scheduled notification is one of the reminders (and not something else). */
export function isReminderIdentifier(identifier: string): boolean {
  return identifier.startsWith(IDENTIFIER_PREFIX);
}

/**
 * The notifications to schedule for a plan: the earliest ones, at most
 * `REMINDERS_CONFIG.maxPendingNotifications`, each with its stable identifier. The identifier
 * names the day and the slot, not the kind: a day whose reminder changes keeps its identifier,
 * so scheduling again replaces it instead of adding a second one.
 */
export function buildNotificationSlots(
  plan: ReminderPlan,
  settings: Pick<ReminderSettings, 'fridayKahfEnabled'>,
): readonly NotificationSlot[] {
  return plan.slice(0, REMINDERS_CONFIG.maxPendingNotifications).map((reminder) => ({
    id: identifierOf(reminder),
    date: reminder.date,
    time: reminder.time,
    kind: reminder.kind,
    target: notificationTargetOf(reminder.kind),
    level: levelOf(reminder, settings),
    category: notificationCategoryOf(reminder.kind),
  }));
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * What a scheduled notification was built from: its kind, its time, the language of its text and
 * its level. A pending notification with another signature is out of date and gets replaced.
 */
export function notificationSignature(slot: NotificationSlot, language: string): string {
  const time = `${twoDigits(slot.time.hour)}:${twoDigits(slot.time.minute)}`;
  return `${slot.kind}@${time}@${language}@${slot.level}`;
}

const READING_SUFFIX = '.reading';
const FRIDAY_SUFFIX = '.friday';

/**
 * The reminders already shown to take away when the app opens or a page is read (D100): every
 * reading reminder, so that yesterday's does not stay under today's and none says what was just
 * done, and the Friday ones of the days before. Today's Friday reminder stays until the evening.
 * Identifiers that are not ours are never touched.
 */
export function remindersToDismiss(shown: readonly string[], today: LocalDate): readonly string[] {
  return shown.filter((id) => {
    if (!isReminderIdentifier(id)) return false;
    if (id.endsWith(READING_SUFFIX)) return true;
    if (!id.endsWith(FRIDAY_SUFFIX)) return false;
    const date = id.slice(IDENTIFIER_PREFIX.length, -FRIDAY_SUFFIX.length);
    return date < today;
  });
}

/**
 * What to cancel and what to schedule so that the pending notifications become the wanted ones.
 * Idempotent: with nothing out of date, both lists are empty. Notifications that are not ours
 * are never cancelled.
 */
export function diffNotifications(
  pending: readonly NotificationRef[],
  wanted: readonly NotificationRef[],
): NotificationDiff {
  const wantedById = new Map(wanted.map((ref) => [ref.id, ref]));
  const pendingById = new Map<string, NotificationRef>();
  const cancel = new Set<string>();

  for (const ref of pending) {
    if (!isReminderIdentifier(ref.id)) continue;
    const target = wantedById.get(ref.id);
    const isCurrent =
      target !== undefined && target.signature === ref.signature && ref.signature !== null;
    if (isCurrent) pendingById.set(ref.id, ref);
    else cancel.add(ref.id);
  }

  const schedule = wanted.filter((ref) => !pendingById.has(ref.id)).map((ref) => ref.id);
  return { cancel: [...cancel], schedule };
}
