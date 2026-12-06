/**
 * The demonstration of the social module (docs/specs/social.md, section 4). Everything here is
 * invented: no real person, no real account, nothing leaves the phone.
 */

/**
 * The people of the demonstration: only the first names of docs/DECISIONS.md, D25 (Omar,
 * Mostapha, Sarah, Taghread). With three names besides Omar, the spec's "friends and a request"
 * are two friends and Taghread's request; accepting it shows her complete garden (audit of
 * 27 November 2026, I1: an invented « Yacine » was outside the list).
 */
export const DEMO_USERS = Object.freeze({
  omar: 'demo-omar',
  mustapha: 'demo-mustapha',
  sarah: 'demo-sarah',
  taghread: 'demo-taghread',
});

/** Who the demonstration signs in, whatever the way chosen. */
export const DEMO_SIGNED_IN_USER = DEMO_USERS.omar;

/**
 * Their names as the demonstration stores them. The app writes them in its own language
 * (`friends.demo`: « مصطفى » in Arabic), as long as nobody has renamed them (D121).
 */
export const DEMO_NAMES = Object.freeze({
  omar: 'Omar',
  mustapha: 'Mostapha',
  sarah: 'Sarah',
  taghread: 'Taghread',
});

export const DEMO_GROUP_ID = 'demo-group-1';
/** As stored; the app writes it in its own language (`friends.invitation.exampleGroup`, D121). */
export const DEMO_GROUP_NAME = 'Famille';

/** Days of reading history the starting data holds, today included: enough for a whole month. */
export const DEMO_HISTORY_DAYS = 35;

/** Seed of the repeatable "random" source that makes the invitation codes of the demonstration. */
export const DEMO_RANDOM_SEED = 20_261_124;
