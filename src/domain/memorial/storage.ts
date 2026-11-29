import { isGender } from '../shared/gender';
import { parseLocalDate, type LocalDate } from '../shared/local-date';
import { MEMORIAL_CONFIG } from './config';
import type { HizbShare, MemorialKhatma, MemorialReader } from './types';

/** The version of the stored khatmas; a change of shape gets a new number. */
export const MEMORIAL_STORAGE_VERSION = 1;

/** The khatmas as one stored text. */
export function serializeMemorialKhatmas(khatmas: readonly MemorialKhatma[]): string {
  return JSON.stringify({ version: MEMORIAL_STORAGE_VERSION, khatmas });
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`Stored memorial khatma: ${label} is not an object`);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string): string {
  if (typeof value !== 'string' || value === '') {
    throw new TypeError(`Stored memorial khatma: ${label} is not a text`);
  }
  return value;
}

function dateOrNull(value: unknown, label: string): LocalDate | null {
  return value === null ? null : parseLocalDate(text(value, label));
}

function list(value: unknown, label: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new TypeError(`Stored memorial khatma: ${label} is not a list`);
  return value;
}

function parseReader(value: unknown): MemorialReader {
  const raw = record(value, 'a reader');
  return { id: text(raw.id, 'a reader id'), name: text(raw.name, 'a reader name') };
}

function parseShare(value: unknown, index: number, readerIds: Set<string>): HizbShare {
  const raw = record(value, 'a share');
  if (raw.hizb !== index + 1) throw new RangeError(`Stored memorial khatma: share ${index + 1}`);
  const readerId = raw.readerId === null ? null : text(raw.readerId, 'a share reader');
  if (readerId !== null && !readerIds.has(readerId)) {
    throw new RangeError(`Stored memorial khatma: share ${index + 1} held by an unknown reader`);
  }
  const pagesRead = list(raw.pagesRead, 'pages read').map((page) => {
    if (typeof page !== 'number' || !Number.isInteger(page) || page < 1) {
      throw new RangeError('Stored memorial khatma: a page read is not a page');
    }
    return page;
  });
  return { hizb: index + 1, readerId, pagesRead, lastReadOn: dateOrNull(raw.lastReadOn, 'day') };
}

function parseKhatma(value: unknown): MemorialKhatma {
  const raw = record(value, 'a khatma');
  const deceased = record(raw.deceased, 'the deceased');
  if (!isGender(deceased.gender)) throw new RangeError('Stored memorial khatma: gender');
  const readers = list(raw.readers, 'readers').map(parseReader);
  const readerIds = new Set(readers.map((reader) => reader.id));
  const shares = list(raw.shares, 'shares');
  if (shares.length !== MEMORIAL_CONFIG.hizbCount) {
    throw new RangeError('Stored memorial khatma: not 60 shares');
  }
  return {
    id: text(raw.id, 'id'),
    inviteCode: text(raw.inviteCode, 'invitation code'),
    deceased: { name: text(deceased.name, 'name'), gender: deceased.gender },
    createdOn: parseLocalDate(text(raw.createdOn, 'creation day')),
    createdBy: text(raw.createdBy, 'creator'),
    readers,
    shares: shares.map((share, index) => parseShare(share, index, readerIds)),
    completedOn: dateOrNull(raw.completedOn, 'completion day'),
  };
}

/**
 * The khatmas read back from storage; nothing stored is none. Damaged data is refused with an
 * explicit error, never half read: the caller decides what to show.
 */
export function parseMemorialKhatmas(raw: string | null): readonly MemorialKhatma[] {
  if (raw === null) return [];
  const stored = record(JSON.parse(raw) as unknown, 'the stored data');
  if (stored.version !== MEMORIAL_STORAGE_VERSION) {
    throw new RangeError(`Stored memorial khatmas: unknown version ${String(stored.version)}`);
  }
  return list(stored.khatmas, 'khatmas').map(parseKhatma);
}
