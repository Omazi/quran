/**
 * Public API of the challenges between friends (D101): reading together, for a time. Two kinds
 * for now, a khatma shared by friends and a surah read every evening. Pure functions: the day,
 * the mushaf's hizb ranges and the counts a server holds are handed in. Nothing here ranks
 * anybody. Not wired yet: it waits for the server (see README.md).
 */
export { CHALLENGE_RULES, type KindRules } from './config';
export { ChallengeRuleError, type ChallengeRefusal } from './errors';
export {
  acceptInvitation,
  createChallenge,
  declineInvitation,
  invitationPreviewFor,
  inviteToChallenge,
} from './challenge';
export { recordEveningRead } from './evening';
export {
  recordChallengePage,
  releaseJuzPart,
  takeJuzPart,
  type ChallengePageRead,
} from './khatma-parts';
export {
  canCreateChallengeToday,
  countActiveChallenges,
  countPendingInvitations,
  incomingInvitationDelivery,
  invitationSeenByCreator,
  isInvitationExpired,
} from './limits';
export { estimateRhythm } from './rhythm';
export { canExtendChallenge, phaseOf } from './status';
export { extendChallenge, leaveChallenge, stopChallenge } from './term';
export { viewFor } from './view';
export type * from './types';
