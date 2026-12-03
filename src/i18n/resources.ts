import arAccount from './locales/ar/account.json';
import arCommon from './locales/ar/common.json';
import arFriends from './locales/ar/friends.json';
import arGarden from './locales/ar/garden.json';
import arGardens from './locales/ar/gardens.json';
import arHome from './locales/ar/home.json';
import arListening from './locales/ar/listening.json';
import arMemorial from './locales/ar/memorial.json';
import arMemorize from './locales/ar/memorize.json';
import arNotifications from './locales/ar/notifications.json';
import arOnboarding from './locales/ar/onboarding.json';
import arProfile from './locales/ar/profile.json';
import arReader from './locales/ar/reader.json';
import arRecitations from './locales/ar/recitations.json';
import arSettings from './locales/ar/settings.json';
import arSync from './locales/ar/sync.json';
import arVerse from './locales/ar/verse.json';
import arWidgets from './locales/ar/widgets.json';
import enAccount from './locales/en/account.json';
import enCommon from './locales/en/common.json';
import enFriends from './locales/en/friends.json';
import enGarden from './locales/en/garden.json';
import enGardens from './locales/en/gardens.json';
import enHome from './locales/en/home.json';
import enListening from './locales/en/listening.json';
import enMemorial from './locales/en/memorial.json';
import enMemorize from './locales/en/memorize.json';
import enNotifications from './locales/en/notifications.json';
import enOnboarding from './locales/en/onboarding.json';
import enProfile from './locales/en/profile.json';
import enReader from './locales/en/reader.json';
import enRecitations from './locales/en/recitations.json';
import enSettings from './locales/en/settings.json';
import enSync from './locales/en/sync.json';
import enVerse from './locales/en/verse.json';
import enWidgets from './locales/en/widgets.json';
import frAccount from './locales/fr/account.json';
import frCommon from './locales/fr/common.json';
import frFriends from './locales/fr/friends.json';
import frGarden from './locales/fr/garden.json';
import frGardens from './locales/fr/gardens.json';
import frHome from './locales/fr/home.json';
import frListening from './locales/fr/listening.json';
import frMemorial from './locales/fr/memorial.json';
import frMemorize from './locales/fr/memorize.json';
import frNotifications from './locales/fr/notifications.json';
import frOnboarding from './locales/fr/onboarding.json';
import frProfile from './locales/fr/profile.json';
import frReader from './locales/fr/reader.json';
import frRecitations from './locales/fr/recitations.json';
import frSettings from './locales/fr/settings.json';
import frSync from './locales/fr/sync.json';
import frVerse from './locales/fr/verse.json';
import frWidgets from './locales/fr/widgets.json';

export const SUPPORTED_LANGUAGES = ['fr', 'en', 'ar'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/** French is the reference language: a key missing elsewhere falls back to it. */
export const FALLBACK_LANGUAGE: AppLanguage = 'fr';

export const RTL_LANGUAGES: readonly AppLanguage[] = ['ar'];

/** One namespace per feature, so each feature owns its own translation files. */
export const NAMESPACES = [
  'common',
  'onboarding',
  'home',
  'garden',
  'gardens',
  'reader',
  'listening',
  'settings',
  'profile',
  'friends',
  'notifications',
  'sync',
  'memorize',
  'memorial',
  'account',
  'widgets',
  'verse',
  'recitations',
] as const;

export const resources = {
  fr: {
    common: frCommon,
    onboarding: frOnboarding,
    home: frHome,
    garden: frGarden,
    gardens: frGardens,
    reader: frReader,
    profile: frProfile,
    listening: frListening,
    settings: frSettings,
    notifications: frNotifications,
    friends: frFriends,
    sync: frSync,
    memorize: frMemorize,
    memorial: frMemorial,
    account: frAccount,
    widgets: frWidgets,
    verse: frVerse,
    recitations: frRecitations,
  },
  en: {
    common: enCommon,
    onboarding: enOnboarding,
    home: enHome,
    garden: enGarden,
    gardens: enGardens,
    reader: enReader,
    profile: enProfile,
    listening: enListening,
    settings: enSettings,
    notifications: enNotifications,
    friends: enFriends,
    sync: enSync,
    memorize: enMemorize,
    memorial: enMemorial,
    account: enAccount,
    widgets: enWidgets,
    verse: enVerse,
    recitations: enRecitations,
  },
  ar: {
    common: arCommon,
    onboarding: arOnboarding,
    home: arHome,
    garden: arGarden,
    gardens: arGardens,
    reader: arReader,
    profile: arProfile,
    listening: arListening,
    settings: arSettings,
    notifications: arNotifications,
    friends: arFriends,
    sync: arSync,
    memorize: arMemorize,
    memorial: arMemorial,
    account: arAccount,
    widgets: arWidgets,
    verse: arVerse,
    recitations: arRecitations,
  },
} as const;
