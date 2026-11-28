/**
 * What can go wrong with an account, in the words of the screens (docs/design/compte, states 06,
 * 07, 10, 11, 16). The data layer turns each answer of Supabase into one of these; the screens
 * say each one where it happened, without an apology, and keep what was typed.
 *
 * - `wrong-credentials`: "L'e-mail ou le mot de passe ne correspond pas." Supabase answers the
 *   same for an unknown address and a wrong password, so as not to reveal who has an account.
 * - `email-used`: the address already has an account (sign-up, or linking it to this phone's).
 * - `weak-password`: refused by the server's own rule.
 * - `same-password`: a new password equal to the old one.
 * - `email-invalid`: the server refused the address.
 * - `offline`: no answer (no network, or the server out of reach).
 * - `link-expired`: the link of an e-mail is too old or was already used (one hour, once).
 * - `rate-limited`: too many tries or e-mails for now.
 * - `not-configured`: the way to sign in is not set up yet (no Google client ID in this build,
 *   Sign in with Apple missing from the app's capabilities, a provider off in the dashboard).
 * - `cancelled`: the person closed the sheet of Apple or Google. Not an error: nothing is said.
 * - `pseudo-taken`: someone took it between the check and the saving.
 * - `pseudo-invalid`, `name-invalid`: refused by the server's rule (the phone checks it first).
 * - `unknown`: anything else; the screen says it calmly and offers to try again.
 */
export const ACCOUNT_PROBLEMS = [
  'wrong-credentials',
  'email-used',
  'weak-password',
  'same-password',
  'email-invalid',
  'offline',
  'link-expired',
  'rate-limited',
  'not-configured',
  'cancelled',
  'pseudo-taken',
  'pseudo-invalid',
  'name-invalid',
  'unknown',
] as const;

export type AccountProblem = (typeof ACCOUNT_PROBLEMS)[number];

/** What the server says of a pseudo (`check_pseudo`): reserved names are shown as taken. */
export type PseudoAvailability = 'available' | 'taken' | 'invalid' | 'reserved';

/** The ways to have a real account (the anonymous one of the phone is not chosen by anyone). */
export type SignInMethod = 'apple' | 'google' | 'email';
