import type { MemorialMood } from '@/ui';

/**
 * Settings of the screens of « Lire pour un défunt » (docs/design/lire-pour-un-defunt, approved by
 * the owner on 28 November 2026; D59). The rules themselves are in `src/domain/memorial`.
 */
export const MEMORIAL_SCREEN_CONFIG = Object.freeze({
  /** Where the khatmas made on this phone are kept. */
  storageKey: 'memorial.khatmas.v1',
  inviteCodeLength: 6,
  /** The link of an invitation (the mockup's `quranapp://khatma/7GQ2XK`). */
  inviteLinkPrefix: 'quranapp://khatma/',
  /**
   * The hour of the home sky whose light falls on the memorial garden in each mood: the dawn and
   * the dusk of the mockup's day, and a night after the moon has risen (`skyStateAt`).
   */
  gardenLightHour: { dawn: 6.4, dusk: 18.4, night: 22.5, twilight: 18.6 } satisfies Record<
    MemorialMood,
    number
  >,
  /**
   * The lights behind the twilight's garden: the hour just after the sun has set, before the moon
   * rises, when the first stars come out (ui-award `memorial`: no sun, no moon, stars).
   */
  twilightLightsHour: 19.5,
  /** At most this many faces in the chip of who read today (the mockup's three). */
  todayFaces: 3,
});
