import { isLocalDate, type LocalDate } from '@/domain/shared/local-date';

import { ID_PATTERN, MAX_ID_LENGTH } from './config';
import type { Challenge, GroupKhatmaChallenge, EveningSurahChallenge } from './types';

/**
 * Guards of the module. The types cannot be trusted at run time: rows come back from a server.
 * A value of the wrong shape is named here with an explicit error; nothing is silently corrected.
 */

function describeKind(value: unknown): string {
  return value === null ? 'null' : typeof value;
}

export function assertUserId(id: string, label: string): void {
  if (typeof id !== 'string') {
    throw new TypeError(`Invalid ${label}: expected an identifier, got ${describeKind(id)}`);
  }
  if (id.length > MAX_ID_LENGTH || !ID_PATTERN.test(id)) {
    throw new RangeError(
      `Invalid ${label}: expected 1 to ${MAX_ID_LENGTH} visible ASCII characters`,
    );
  }
}

export function assertDay(date: LocalDate, label: string): void {
  if (typeof date !== 'string' || !isLocalDate(date)) {
    throw new RangeError(`Invalid ${label}: "${String(date)}" (expected a real YYYY-MM-DD date)`);
  }
}

export function assertWhole(value: number, min: number, max: number, label: string): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be a whole number from ${min} to ${max}, got ${value}`);
  }
}

/** A count that comes from a server: a whole number, 0 or more. */
export function assertCount(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a whole number, 0 or more, got ${value}`);
  }
}

export function assertKhatma(
  challenge: Challenge,
  action: string,
): asserts challenge is GroupKhatmaChallenge {
  if (challenge.kind !== 'group-khatma') {
    throw new TypeError(`${action} is for a group khatma, not for ${challenge.kind}`);
  }
}

export function assertEveningSurah(
  challenge: Challenge,
  action: string,
): asserts challenge is EveningSurahChallenge {
  if (challenge.kind !== 'evening-surah') {
    throw new TypeError(`${action} is for an evening surah, not for ${challenge.kind}`);
  }
}
