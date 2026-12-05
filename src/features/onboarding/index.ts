/**
 * The first-launch flow in the "voix" direction (docs/specs/ui-lot1.md, A.3): its pages as data,
 * the screen that shows them, and the hooks that build its model and load Al-Fatiha.
 */

export { picturesMounted } from './intro-pictures';
export { DawnEarth, type DawnEarthProps } from './stage/dawn-earth';
export { OnboardingScreen, type OnboardingScreenProps } from './onboarding-screen';
export {
  FIRST_LAUNCH_PAGES,
  ONBOARDING_PAGES,
  ONBOARDING_PAGES_FULL,
  type Introduction,
  type OnboardingPage,
  type OnboardingPageKind,
} from './pages';
export { useFatihaPage } from './use-fatiha';
export {
  useIntroduction,
  useOnboarding,
  type OnboardingActions,
  type OnboardingDependencies,
  type OnboardingModel,
} from './use-onboarding';
