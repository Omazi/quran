/**
 * What the check asks of the profile (D134), read where the check's build reads its launch; null
 * in every other build. Kept here so that the profile's hooks and route read one name each.
 */
export {
  screenCheckHeldDay as profileHeldDayAsked,
  screenCheckWeekClock as profileCheckClock,
} from '@/features/screen-check/pinned-clock';
