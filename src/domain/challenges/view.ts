import { MEMORIAL_CONFIG, juzCellsOf, myPartsOf, type HizbRanges } from '@/domain/memorial';
import { compareLocalDates, type LocalDate } from '@/domain/shared/local-date';
import type { UserId } from '@/domain/social';

import { ChallengeRuleError } from './errors';
import { toMemorial } from './khatma-parts';
import {
  activeMemberOf,
  activeMembersOf,
  canExtendChallenge,
  completedOn,
  dayCountFromStart,
  eveningDaysOf,
  phaseOf,
} from './status';
import type {
  Challenge,
  ChallengeView,
  EveningSurahChallenge,
  EveningView,
  GroupKhatmaChallenge,
  JuzCellView,
  KhatmaView,
} from './types';
import { assertDay, assertUserId } from './validation';

/** The people in the order they joined, those the viewer must not see left out. */
function visibleIds(
  ids: Iterable<UserId>,
  joinOrder: readonly UserId[],
  hidden: ReadonlySet<UserId>,
) {
  const wanted = new Set(ids);
  return joinOrder.filter((id) => wanted.has(id) && !hidden.has(id));
}

function khatmaViewOf(
  challenge: GroupKhatmaChallenge,
  viewerId: UserId,
  ranges: HizbRanges,
  joinOrder: readonly UserId[],
  hidden: ReadonlySet<UserId>,
): KhatmaView {
  const memorial = toMemorial(challenge);
  const cells: JuzCellView[] = juzCellsOf(memorial, ranges).map((cell) => ({
    juz: cell.juz,
    status: cell.status,
    // A holder who left keeps a juz read to its end: the order is still the one they joined in.
    holderIds: visibleIds(cell.readerIds, joinOrder, hidden),
  }));
  const countOf = (status: JuzCellView['status']) =>
    cells.filter((cell) => cell.status === status).length;
  return {
    kind: 'group-khatma',
    juzTotal: MEMORIAL_CONFIG.juzCount,
    juzDone: countOf('done'),
    juzReading: countOf('reading'),
    juzFree: countOf('free'),
    cells,
    mine: myPartsOf(memorial, viewerId, ranges).all,
  };
}

function eveningViewOf(
  challenge: EveningSurahChallenge,
  viewerId: UserId,
  today: LocalDate,
  joinOrder: readonly UserId[],
  hidden: ReadonlySet<UserId>,
): EveningView {
  const readsSoFar = challenge.eveningReads.filter(
    (read) => compareLocalDates(read.day, today) <= 0,
  );
  const tonight = readsSoFar.filter((read) => read.day === today).map((read) => read.userId);
  const mine = new Set(
    readsSoFar.filter((read) => read.userId === viewerId).map((read) => read.day),
  );
  return {
    kind: 'evening-surah',
    surah: challenge.surah,
    eveningsTotal: challenge.durationDays,
    eveningsRead: eveningDaysOf({ ...challenge, eveningReads: readsSoFar }).length,
    readTonightIds: visibleIds(tonight, joinOrder, hidden),
    iReadTonight: tonight.includes(viewerId),
    myEvenings: mine.size,
  };
}

/**
 * What one member sees of a challenge. Nobody is ranked: the people are always listed in the
 * order they joined; the others appear by the state of the juz they hold or by having read this
 * evening, never by a number of pages or evenings; the only per-person numbers are the viewer's
 * own. `hiddenIds` are the people the viewer must not see (a block, either way): they leave
 * every list, and the counts stay.
 */
export function viewFor(
  challenge: Challenge,
  viewerId: UserId,
  today: LocalDate,
  ranges: HizbRanges,
  hiddenIds: ReadonlySet<UserId> = new Set(),
): ChallengeView {
  assertUserId(viewerId, 'viewer');
  assertDay(today, 'today');
  if (activeMemberOf(challenge, viewerId) === undefined) {
    throw new ChallengeRuleError('not-a-member', 'only a member sees the challenge');
  }
  const phase = phaseOf(challenge, today);
  const joinOrder = challenge.members.map((member) => member.userId);
  const done = completedOn(challenge);
  const isInWindow =
    compareLocalDates(today, challenge.startsOn) >= 0 &&
    compareLocalDates(today, challenge.endsOn) <= 0;
  return {
    id: challenge.id,
    kind: challenge.kind,
    name: challenge.name,
    creatorId: challenge.creatorId,
    isCreator: viewerId === challenge.creatorId,
    phase,
    startsOn: challenge.startsOn,
    endsOn: challenge.endsOn,
    durationDays: challenge.durationDays,
    dayNumber: phase === 'running' && isInWindow ? dayCountFromStart(challenge, today) : null,
    participantIds: visibleIds(
      activeMembersOf(challenge).map((member) => member.userId),
      joinOrder,
      hiddenIds,
    ),
    progress:
      challenge.kind === 'group-khatma'
        ? khatmaViewOf(challenge, viewerId, ranges, joinOrder, hiddenIds)
        : eveningViewOf(challenge, viewerId, today, joinOrder, hiddenIds),
    daysTaken: phase === 'succeeded' && done !== null ? dayCountFromStart(challenge, done) : null,
    canExtend: canExtendChallenge(challenge, viewerId, today),
  };
}
