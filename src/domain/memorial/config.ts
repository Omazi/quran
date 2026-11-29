import { HIZB_COUNT, HIZB_PER_JUZ, JUZ_COUNT, PAGE_COUNT } from '../quran/types';

/**
 * The rules of a khatma read for a deceased person (docs/design/lire-pour-un-defunt, approved by
 * the owner on 28 November 2026; decision D59), as named constants.
 */
export const MEMORIAL_CONFIG = {
  /** The shares of the khatma: always the 60 hizb; a juz is its two hizb taken together. */
  hizbCount: HIZB_COUNT,
  juzCount: JUZ_COUNT,
  hizbPerJuz: HIZB_PER_JUZ,
  /**
   * The memorial garden never starts from bare earth (a patch of brown earth reads as a grave):
   * at its birth the water already runs and the four lawns are there, the garden's step 8. The
   * khatma then leads it to its last step.
   */
  gardenFirstStep: 8,
  gardenLastStep: HIZB_COUNT,
  /** The pages of the mushaf, which the garden's growth is counted against. */
  mushafPages: PAGE_COUNT,
  /** The deceased person's name: what a person types, trimmed, at most this many characters. */
  nameMaxLength: 40,
  /** A reader's name as the khatma shows it. */
  readerNameMaxLength: 40,
  /** The invitation code: six characters without the ones that read alike (0/O, 1/I). */
  inviteCodePattern: /^[A-HJ-NP-Z2-9]{6}$/,
} as const;
