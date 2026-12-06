import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { getLocales } from 'expo-localization';
import {
  getPermissionsAsync,
  PermissionStatus,
  requestPermissionsAsync,
  scheduleNotificationAsync,
} from 'expo-notifications';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import * as React from 'react';

import { DEMO_USERS } from '@/data/social';
import { setCamera } from '@/features/friends/test-support/camera';
import { freshAppDemoForTest } from '@/features/friends/test-support/demo';
import { DIRECTION_RESTART_KEY } from '@/features/settings';
import { REJECTED_DATA_KEY, RESET_NOTICE_KEY, STORED_DATA_KEY, STORED_DATA_VERSION } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { onNightSkyColors, palette } from '@/ui/tokens';
import {
  iosPaletteColor,
  resetDeviceConditions,
  setDeviceConditions,
  type RenderedElement,
} from '@/ui/test-support/environment';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo', () => ({
  ...jest.requireActual<typeof import('expo')>('expo'),
  reloadAppAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));
jest.mock('expo-notifications', () => ({
  ...jest
    .requireActual<typeof import('@/data/notifications/test-support/quiet-expo-notifications')>(
      '@/data/notifications/test-support/quiet-expo-notifications',
    )
    .loadQuietly(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  // The root layout keeps the reminders scheduled and listens to taps: no system behind it here.
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  setNotificationChannelAsync: jest.fn(async () => null),
  setNotificationCategoryAsync: jest.fn(async () => ({})),
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponse: jest.fn(),
}));
jest.mock(
  'expo-camera',
  () =>
    jest.requireActual<typeof import('@/features/friends/test-support/camera')>(
      '@/features/friends/test-support/camera',
    ).fakeExpoCamera,
);
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hide: jest.fn(),
}));

const WINDOW = { x: 0, y: 0, width: 390, height: 700 };
/** The last of the four pages of the first launch (D113), and of the eleven of the replay. */
const LAST_PAGE = 3;
const REPLAY_LAST_PAGE = 10;
/** « + » beside the title of the Proches tab, which opens « Ajouter un proche » (D94). */
const INVITE = 'Ajouter un proche';

/** The first launch loads every route of the app: it needs more than Jest's five seconds. */
jest.setTimeout(30_000);

function setDeviceLanguage(languageCode: string): void {
  jest.mocked(getLocales).mockReturnValue([
    {
      languageCode,
      languageTag: languageCode,
      languageScriptCode: null,
      regionCode: null,
      languageRegionCode: null,
      currencyCode: null,
      currencySymbol: null,
      languageCurrencyCode: null,
      languageCurrencySymbol: null,
      decimalSeparator: null,
      digitGroupingSeparator: null,
      textDirection: languageCode === 'ar' ? 'rtl' : 'ltr',
      measurementSystem: null,
      temperatureUnit: null,
    },
  ]);
}

function setPermission(status: PermissionStatus, answer = status): void {
  const response = (value: PermissionStatus) => ({
    status: value,
    granted: value === PermissionStatus.GRANTED,
    canAskAgain: value === PermissionStatus.UNDETERMINED,
    expires: 'never' as const,
  });
  jest.mocked(getPermissionsAsync).mockResolvedValue(response(status));
  jest.mocked(requestPermissionsAsync).mockImplementation(async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValue(response(answer));
    return response(answer);
  });
}

/** Puts on the device what a person with these settings would have there. */
async function store(settings: Record<string, unknown>): Promise<void> {
  const firstLaunch = createTestAppStore().getState().settings;
  await AsyncStorage.setItem(
    STORED_DATA_KEY,
    JSON.stringify({
      version: STORED_DATA_VERSION,
      settings: { ...firstLaunch, ...settings },
      journal: [],
    }),
  );
}

async function storedSettings(): Promise<Record<string, unknown>> {
  const raw = await AsyncStorage.getItem(STORED_DATA_KEY);
  if (raw === null) throw new Error('Nothing is stored.');
  return (JSON.parse(raw) as { settings: Record<string, unknown> }).settings;
}

/**
 * A stored setting once the app has written the expected value. Polled without `waitFor`: under
 * the fake timers of `renderRouter`, a `waitFor` whose check is a promise can return while its
 * own `act()` is still advancing the clock, and that `act()`, left running, swallows the renders
 * of the next tests (see `isAnActStillRunning`).
 */
async function storedSettingOnceWritten(name: string, expected: unknown): Promise<unknown> {
  for (let turn = 0; turn < 100; turn += 1) {
    if ((await storedSettings())[name] === expected) break;
  }
  return (await storedSettings())[name];
}

/** Opens the app as the phone does: the real routes of `src/app`, at the given address. */
function openApp(initialUrl = '/') {
  return renderRouter({ appDir: 'src/app', overrides: {} }, { initialUrl });
}

function layOut(element: RenderedElement) {
  return fireEvent(element, 'layout', { nativeEvent: { layout: WINDOW } });
}

/** Gives the pager of the introduction its size, as the platform would. */
async function layOutIntroduction(): Promise<void> {
  // The stage is laid out from the screen's size, then the pager from its own.
  await layOut(await screen.findByTestId('onboarding'));
  await layOut(await screen.findByTestId('onboarding-pager-pages'));
}

/** Turns the pages up to the one asked, one step at a time, as a screen reader would. */
async function swipeToPage(page: number) {
  const dots = () =>
    screen.getByTestId('onboarding-pager-indicator', { includeHiddenElements: true });
  for (let step = 0; step < page; step += 1) {
    await fireEvent(dots(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  }
}

/**
 * What the app has written under a key, once its writes have settled. The writes are promises,
 * not renders: they are awaited here without `waitFor`, whose polling would overlap them.
 */
async function writtenUnder(key: string, expected: string | null): Promise<string | null> {
  for (let turn = 0; turn < 100; turn += 1) {
    if ((await AsyncStorage.getItem(key)) === expected) break;
  }
  return AsyncStorage.getItem(key);
}

function tabsHost(): RenderedElement {
  const host = screen.container.queryAll(({ type }) => type === 'RNSTabsHostIOS')[0];
  if (host === undefined) throw new Error('The tab bar is not on screen.');
  return host;
}

function tabs(): RenderedElement[] {
  return screen.container.queryAll(({ type }) => type === 'RNSTabsScreenIOS');
}

/**
 * True while an `act()` is running: React keeps a queue of the work done inside it. At the start
 * of a test, that is an `act()` left running by an earlier test (an unawaited one, or a
 * `waitFor` that returned while its own `act()` was still advancing the clock). Every render
 * after it is taken for part of that `act()` and waits for it: nothing renders, and the route
 * seems to be the one of the earlier test. React has no public way to ask, so this reads its
 * shared internals (react, `act`); if they change, the check finds nothing rather than failing.
 */
function isAnActStillRunning(): boolean {
  // `as`: the internals are not part of React's types.
  const internals = (
    React as unknown as {
      __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?: { actQueue?: unknown };
    }
  ).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  return internals?.actQueue !== null && internals?.actQueue !== undefined;
}

beforeEach(async () => {
  if (isAnActStillRunning()) {
    throw new Error(
      'An act() of an earlier test is still running: this test would render nothing.',
    );
  }
  await AsyncStorage.clear();
  jest.clearAllMocks();
  freshAppDemoForTest();
  setDeviceLanguage('fr');
  setPermission(PermissionStatus.UNDETERMINED, PermissionStatus.GRANTED);
});

afterEach(resetDeviceConditions);

describe('first launch', () => {
  it('opens on the introduction, in the language of the device, once everything is ready', async () => {
    setDeviceLanguage('en');
    const app = await openApp();
    await layOutIntroduction();

    expect(app.getPathname()).toBe('/onboarding');
    expect(screen.getByRole('header', { name: 'Bare earth.' })).toBeOnTheScreen();
    expect(SplashScreen.hide).toHaveBeenCalled();
    // The seed is drawn and kept from the very first launch.
    expect(typeof (await storedSettings()).userSeed).toBe('number');
    expect((await storedSettings()).onboardingCompleted).toBe(false);
  });

  it('opens on the introduction after a fresh install (nothing stored), its pages turned sideways', async () => {
    // A phone where the app was deleted and installed again: nothing at all is stored.
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    const app = await openApp();
    await layOutIntroduction();
    expect(app.getPathname()).toBe('/onboarding');
    expect(screen.getByRole('header', { name: 'Une terre nue.' })).toBeOnTheScreen();
    // Sideways: the next page waits one width to the right, the hint says to swipe it in.
    const next = screen.getByTestId('onboarding-copy-gardens', { includeHiddenElements: true });
    expect(next.parent).toHaveStyle({ transform: [{ translateX: WINDOW.width }] });
    expect(screen.getByText('Glisse pour tourner la page')).toBeOnTheScreen();
    expect(screen.queryByText('Glisse vers le haut')).toBeNull();
    // No way to skip it (owner: no "Passer" button).
    expect(screen.queryByRole('button', { name: /passer/i })).toBeNull();
  });

  it('opens on the introduction again after a reinstall, even if it was finished before', async () => {
    await store({ onboardingCompleted: true });
    // Deleting the app deletes what it stored: the next install starts empty.
    await AsyncStorage.clear();
    const app = await openApp();
    await layOutIntroduction();
    expect(app.getPathname()).toBe('/onboarding');
  });

  it('describes the garden of each of the four pages as the person turns them (D113)', async () => {
    await openApp();
    await layOutIntroduction();
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 1 sur 4',
    });
    // Only the page shown is described to screen readers: its scene, then its words. Page 3's dry
    // garden is a button until it is touched.
    const labels: string[] = [];
    for (let page = 0; page <= 3; page += 1) {
      const scenes = [...screen.queryAllByRole('image'), ...screen.queryAllByRole('button')].filter(
        (element) =>
          String(element.props.accessibilityLabel).startsWith('Jardin') ||
          String(element.props.accessibilityLabel).startsWith('Ton jardin'),
      );
      expect(scenes).toHaveLength(1);
      labels.push(String(scenes[0]?.props.accessibilityLabel));
      await swipeToPage(1);
    }
    expect(labels).toEqual([
      'Jardin : terre nue',
      'Ton jardin complet. Derrière lui, six autres jardins à venir. Jardin 1 sur 7.',
      'Jardin après 14 jours sans lecture',
      expect.stringMatching(/^Ton jardin dans un mois/),
    ]);
  });

  it('gives no way out of the introduction but its last page: no header, no back swipe', async () => {
    await openApp();
    await layOutIntroduction();
    const header = screen.container.queryAll(({ type }) => type === 'RNSScreenStackHeaderConfig');
    expect(header.every(({ props }) => props.hidden === true)).toBe(true);
    const introduction = screen.container
      .queryAll(({ type }) => type === 'RNSScreen')
      .find(({ props }) => String(props.screenId).startsWith('onboarding'));
    expect(introduction).toHaveProp('gestureEnabled', false);
  });

  it('ends on the tabs after the last page, having asked for the permission to notify', async () => {
    const app = await openApp();
    await layOutIntroduction();
    await swipeToPage(LAST_PAGE);
    expect(await screen.findByRole('header', { name: 'Ton objectif du jour.' })).toBeOnTheScreen();
    // What the reminder will do is said on the page, and the person chose it (D113).
    expect(screen.getByRole('switch', { name: 'Me le rappeler' })).toHaveProp('value', true);

    await fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    // The system's alert right away, with no screen before it (D113); then the threshold puts the
    // garden under its water, and opens it.
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('notification-ask-preview')).toBeNull();
    // The garden opens with `?welcome=1`: the home may then offer an account.
    expect(app.getSearchParams()).toMatchObject({ welcome: '1' });
    expect(tabs()).toHaveLength(5);
    expect((await storedSettings()).onboardingCompleted).toBe(true);
    // The reminders chosen in the introduction are scheduled once it is finished and allowed.
    await waitFor(() => expect(scheduleNotificationAsync).toHaveBeenCalled());
  });

  it('ends on the tabs as well when the person refuses the notifications', async () => {
    setPermission(PermissionStatus.UNDETERMINED, PermissionStatus.DENIED);
    const app = await openApp();
    await layOutIntroduction();
    await swipeToPage(LAST_PAGE);
    await fireEvent.press(await screen.findByRole('button', { name: 'Créer mon jardin' }));
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect((await storedSettings()).onboardingCompleted).toBe(true);
    expect(scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('with « Me le rappeler » off, opens the garden without the system alert, kept for later (D113)', async () => {
    const app = await openApp();
    await layOutIntroduction();
    await swipeToPage(LAST_PAGE);
    await fireEvent(
      await screen.findByRole('switch', { name: 'Me le rappeler' }),
      'valueChange',
      false,
    );
    expect(screen.getByText('Sans rappel. Tu pourras l’activer dans Réglages.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(app.getSearchParams()).toMatchObject({ welcome: '1' });
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
    expect(await storedSettingOnceWritten('onboardingCompleted', true)).toBe(true);
    expect(((await storedSettings()).reminders as { dailyEnabled: boolean }).dailyEnabled).toBe(
      false,
    );
  });

  it('does not let a link into the tabs skip the introduction', async () => {
    const app = await openApp('/profile');
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
  });

  it('starts as a first launch, without crashing, when what is stored is corrupt', async () => {
    await AsyncStorage.setItem(STORED_DATA_KEY, '{"version":1,"settings":{"dailyGoalPages":9000}');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const app = await openApp();
    await layOutIntroduction();
    expect(app.getPathname()).toBe('/onboarding');
    expect(screen.getByRole('header', { name: 'Une terre nue.' })).toBeOnTheScreen();
    expect((await storedSettings()).dailyGoalPages).toBe(5);
    warn.mockRestore();
  });
});

describe('returning person', () => {
  beforeEach(() => store({ onboardingCompleted: true }));

  it('opens on the tabs: Jardin, Coran, Proches, Profil, one word and one outline symbol each (maquette-wow, deviation 175), then the Reconnaître rosette (D89)', async () => {
    const app = await openApp();
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));

    expect(tabs().map(({ props }) => [props.title, props.icon])).toEqual([
      ['Jardin', { sf: 'leaf' }],
      ['Coran', { sf: 'book' }],
      ['Proches', { sf: 'person.2' }],
      ['Profil', { sf: 'person' }],
      // The Reconnaître rosette (D89): its drawn symbol, no word under it (VoiceOver hears its name).
      ['', { renderingMode: 'template', src: expect.anything() }],
    ]);
    // The selected tab takes the action green (owner's decision of 25 November 2026), and the bar
    // the direction React Native runs in.
    expect(tabsHost()).toHaveProp('tabBarTintColor', iosPaletteColor('actionTint'));
    expect(tabsHost()).toHaveProp('layoutDirection', 'ltr');
    expect(tabsHost()).toHaveProp('tabBarHidden', undefined);
    expect(SplashScreen.hide).toHaveBeenCalled();
    expect(reloadAppAsync).not.toHaveBeenCalled();
  });

  // docs/specs/reader.md, section 1: the tab is the table of contents of the mushaf.
  it('finds the table of contents in the Quran tab', async () => {
    const app = await openApp('/quran');
    await waitFor(() => expect(app.getPathname()).toBe('/quran'));
    expect(screen.getByRole('header', { name: 'Coran' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Commencer Al-Fatiha, page 1' })).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^contents-surah-/)).toHaveLength(114);
  });

  it('opens the reader on a page', async () => {
    const app = await openApp('/reader/293');
    await waitFor(() => expect(app.getPathname()).toBe('/reader/293'));
    expect(screen.getByTestId('reader')).toBeOnTheScreen();
  });

  it('says when a page of the reader does not exist', async () => {
    const missing = await openApp('/reader/605');
    await waitFor(() => expect(missing.getPathname()).toBe('/reader/605'));
    expect(screen.getByText('Page introuvable')).toBeOnTheScreen();
  });

  it('finds the settings they made, and can change them', async () => {
    await store({ onboardingCompleted: true, dailyGoalPages: 12 });
    setPermission(PermissionStatus.GRANTED);
    const app = await openApp('/profile');
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    // The settings are behind the last row of the profile, on a page with the system bar.
    expect(screen.queryByRole('adjustable', { name: 'Pages par jour' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Réglages' }));
    await waitFor(() => expect(app.getPathname()).toBe('/settings'));
    const header = screen.container
      .queryAll(({ type }) => type === 'RNSScreenStackHeaderConfig')
      .find(({ props }) => props.title === 'Réglages');
    expect(header).toHaveProp('hidden', false);
    expect(header).toHaveProp('color', palette.actionTint.light);
    expect(screen.getByRole('adjustable', { name: 'Pages par jour' })).toHaveAccessibilityValue({
      text: '12',
    });

    await fireEvent.press(screen.getByTestId('daily-goal-increment'));
    expect(await storedSettingOnceWritten('dailyGoalPages', 13)).toBe(13);

    // The back button of the bar returns to the profile.
    await act(() => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
  });

  it('keeps the language they chose, whatever the language of the device', async () => {
    await store({ onboardingCompleted: true, language: 'en' });
    setDeviceLanguage('fr');
    await openApp('/profile');
    // The profile's title is the person's name when there is one (D95): its settings button
    // speaks the chosen language.
    expect(await screen.findByRole('button', { name: 'Settings' })).toBeOnTheScreen();
    expect(tabs().map(({ props }) => props.title)).toEqual([
      'Garden',
      'Quran',
      'Friends',
      'Profile',
      '',
    ]);
  });

  it('gets a mirrored tab bar and Arabic names when the app runs in Arabic', async () => {
    await store({ onboardingCompleted: true, language: 'ar' });
    setDeviceConditions({ rightToLeft: true });
    const app = await openApp();
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(tabs().map(({ props }) => props.title)).toEqual([
      'الحديقة',
      'القرآن',
      'الأحبّة',
      'الملف الشخصي',
      '',
    ]);
    expect(tabsHost()).toHaveProp('layoutDirection', 'rtl');
    expect(reloadAppAsync).not.toHaveBeenCalled();
  });

  it('finds the Proches tab: the friends at once (no sign-in, flag off), and their pages under the tab bar', async () => {
    const app = await openApp('/friends');
    expect(await screen.findByTestId('friends-list')).toBeOnTheScreen();
    // No real friend (the demonstration): the title is the invitation (D114).
    expect(screen.getByRole('header', { name: 'Lis avec tes proches.' })).toBeOnTheScreen();
    expect(screen.queryByTestId('friends-sign-in')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: INVITE }));
    await waitFor(() => expect(app.getPathname()).toBe('/friends/add'));
    expect(await screen.findByLabelText('Code d’invitation')).toBeOnTheScreen();
    // "Ajouter un proche" is a sheet of the tab (maquettes 2026-11-26, 5b; `presentation:
    // 'modal'` in its layout, which this renderer does not show): over the list, with the
    // system bar and its title; the tab bar is not hidden.
    expect(app.getSegments()).toEqual(['(tabs)', 'friends', 'add']);
    expect(tabs()).toHaveLength(5);
    expect(tabsHost()).toHaveProp('tabBarHidden', undefined);
    const header = screen.container
      .queryAll(({ type }) => type === 'RNSScreenStackHeaderConfig')
      .find(({ props }) => props.title === 'Ajouter un proche');
    expect(header).toHaveProp('hidden', false);
  });

  it('scans a friend, then shows their page under the tab bar, and goes back to the list', async () => {
    const { demo } = freshAppDemoForTest();
    const invite = await demo.repositoryAs(DEMO_USERS.taghread).createInvite();
    setCamera('undetermined', 'granted');
    const app = await openApp('/friends');
    // From the sheet: it closes, then the scanner opens as a page of the tab.
    await fireEvent.press(await screen.findByRole('button', { name: INVITE }));
    await waitFor(() => expect(app.getPathname()).toBe('/friends/add'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Scanner un QR code' }));
    await waitFor(() => expect(app.getPathname()).toBe('/friends/scan'));
    expect(tabs()).toHaveLength(5);

    // Taghread's invitation, as her phone shows it.
    await fireEvent(await screen.findByTestId('camera-view'), 'barcodeScanned', {
      data: `quranapp://invite/${invite.code}`,
      type: 'qr',
    });
    await waitFor(() => expect(app.getPathname()).toBe(`/friends/${DEMO_USERS.taghread}`));
    expect(tabs()).toHaveLength(5);
    // The scanner and "Ajouter un proche" are gone: back leads to the list.
    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/friends'));
  });

  it('opens a link of invitation on "Ajouter un proche", its code in the field', async () => {
    const app = await openApp('/invite/ABCDEFGH');
    await waitFor(() => expect(app.getPathname()).toBe('/friends/add'));
    expect(await screen.findByLabelText('Code d’invitation')).toHaveDisplayValue('ABCD EFGH');
    expect(tabs()).toHaveLength(5);
  });

  it('can see the introduction again from the settings, with a back button, and finish it', async () => {
    setPermission(PermissionStatus.GRANTED);
    const app = await openApp('/profile');
    await fireEvent.press(await screen.findByRole('button', { name: 'Réglages' }));
    await waitFor(() => expect(app.getPathname()).toBe('/settings'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Revoir la présentation' }));
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
    await layOutIntroduction();

    // Opened again, the introduction shows the system's header and its back button.
    const header = screen.container
      .queryAll(({ type }) => type === 'RNSScreenStackHeaderConfig')
      .find(({ props }) => props.title === 'Présentation');
    expect(header).toHaveProp('hidden', false);
    // The back button and the title follow the sky, as the time and the battery do: light over
    // the dark dawn of page 1, never the green that read at 1.06:1 there (D121, bug 2).
    expect(header).toHaveProp('color', onNightSkyColors.ink);

    // Opened again, it is the eleven pages (D113); the flow simply ends: "Terminé", and the system
    // is asked nothing.
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 1 sur 11',
    });
    await swipeToPage(REPLAY_LAST_PAGE);
    await fireEvent.press(await screen.findByRole('button', { name: 'Terminé' }));
    await waitFor(() => expect(app.getPathname()).toBe('/settings'));
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
    expect(screen.getByRole('adjustable', { name: 'Pages par jour' })).toBeOnTheScreen();
  });
});

describe('stored data that could not be read back', () => {
  /** Sound settings of a returning person, and a journal the app cannot trust. */
  async function storeDamagedJournal(): Promise<string> {
    const settings = { ...createTestAppStore().getState().settings, onboardingCompleted: true };
    const raw = JSON.stringify({ version: STORED_DATA_VERSION, settings, journal: 'damaged' });
    await AsyncStorage.setItem(STORED_DATA_KEY, raw);
    return raw;
  }

  it('shows no badge on any tab when all is well', async () => {
    await store({ onboardingCompleted: true });
    const app = await openApp();
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(tabs().map(({ props }) => props.badgeValue)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('marks the profile tab, says there what happened, and forgets it once read', async () => {
    const raw = await storeDamagedJournal();
    setPermission(PermissionStatus.GRANTED);
    const app = await openApp('/profile');
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));

    // No alert at launch: a badge leads to the explanation, written in the profile.
    expect(tabs().map(({ props }) => props.badgeValue)).toEqual([
      undefined,
      undefined,
      undefined,
      '!',
    ]);
    expect(screen.getByRole('header', { name: 'À savoir' })).toBeOnTheScreen();
    expect(
      screen.getByText(/L’appli n’a pas pu relire ton journal de lecture\./),
    ).toBeOnTheScreen();
    // What could not be read is kept aside on the device, as it was.
    expect(await writtenUnder(REJECTED_DATA_KEY, raw)).toBe(raw);
    expect(await writtenUnder(RESET_NOTICE_KEY, 'journal')).toBe('journal');
    // The settings have their own page now: the row that opens it is still on the profile.
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'D’accord' }));
    await waitFor(() =>
      expect(tabs().map(({ props }) => props.badgeValue)).toEqual([
        undefined,
        undefined,
        undefined,
        undefined,
      ]),
    );
    expect(screen.queryByRole('header', { name: 'À savoir' })).toBeNull();
    expect(await writtenUnder(RESET_NOTICE_KEY, null)).toBeNull();
    expect(await AsyncStorage.getItem(REJECTED_DATA_KEY)).toBe(raw);
  });

  it('still says it at the next launch when the app was closed before it was read', async () => {
    await store({ onboardingCompleted: true });
    await AsyncStorage.setItem(RESET_NOTICE_KEY, 'settings');
    setPermission(PermissionStatus.GRANTED);
    const app = await openApp('/profile');
    await waitFor(() => expect(app.getPathname()).toBe('/profile'));
    expect(tabs().map(({ props }) => props.badgeValue)).toEqual([
      undefined,
      undefined,
      undefined,
      '!',
    ]);
    expect(screen.getByText(/L’appli n’a pas pu relire tes réglages\./)).toBeOnTheScreen();
  });
});

describe('links', () => {
  it('opened on the introduction once it is finished, ends on the tabs: nobody is stuck', async () => {
    await store({ onboardingCompleted: true });
    setPermission(PermissionStatus.GRANTED);
    const app = await openApp('/onboarding');
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
    await layOutIntroduction();
    await swipeToPage(REPLAY_LAST_PAGE);

    // There is no screen behind the introduction to go back to.
    await fireEvent.press(await screen.findByRole('button', { name: 'Terminé' }));
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(app.getPathname()).toBe('/');
    expect(tabs()).toHaveLength(5);
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('explains an address that leads nowhere, and offers the way back to the garden', async () => {
    await store({ onboardingCompleted: true });
    const app = await openApp('/nowhere/at/all');
    expect(await screen.findByText('Cette page n’existe pas')).toBeOnTheScreen();
    expect(
      screen.getByText('Le lien que tu as suivi ne mène nulle part dans l’appli.'),
    ).toBeOnTheScreen();
    // The app's own words, not the router's "Unmatched Route" page, and no bare header.
    expect(screen.queryByText(/unmatched/i)).toBeNull();
    const header = screen.container
      .queryAll(({ type }) => type === 'RNSScreenStackHeaderConfig')
      .find(({ props }) => props.title === '+not-found');
    expect(header).toHaveProp('hidden', true);

    await fireEvent.press(screen.getByRole('button', { name: 'Revenir au jardin' }));
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(app.getPathname()).toBe('/');
  });

  it('explains it in the language of the person', async () => {
    await store({ onboardingCompleted: true, language: 'ar' });
    setDeviceConditions({ rightToLeft: true });
    await openApp('/nowhere');
    expect(await screen.findByText('هذه الصفحة غير موجودة')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'العودة إلى الحديقة' })).toBeOnTheScreen();
  });

  it('leads a person who has not seen the introduction to it, not past it', async () => {
    const app = await openApp('/nowhere');
    await fireEvent.press(await screen.findByRole('button', { name: 'Revenir au jardin' }));
    await waitFor(() => expect(app.getPathname()).toBe('/onboarding'));
  });
});

describe('writing direction at start-up', () => {
  it('restarts once, before showing anything, when Arabic starts in a left-to-right app', async () => {
    setDeviceLanguage('ar');
    // As on a phone: the app stops when it restarts, so the call never comes back.
    jest.mocked(reloadAppAsync).mockReturnValueOnce(new Promise(() => {}));
    await openApp();
    await waitFor(() => expect(reloadAppAsync).toHaveBeenCalledTimes(1));

    expect(await AsyncStorage.getItem(DIRECTION_RESTART_KEY)).toBe('rtl');
    expect(screen.queryByTestId('onboarding')).toBeNull();
    expect(SplashScreen.hide).not.toHaveBeenCalled();
  });

  it('does not restart a second time if the first restart changed nothing', async () => {
    setDeviceLanguage('ar');
    await AsyncStorage.setItem(DIRECTION_RESTART_KEY, 'rtl');
    await openApp();
    await layOutIntroduction();

    // The app shows itself in Arabic, in the direction it has, and says nothing false about it.
    expect(screen.getByRole('header', { name: 'أرض جرداء.' })).toBeOnTheScreen();
    expect(reloadAppAsync).not.toHaveBeenCalled();
    expect(SplashScreen.hide).toHaveBeenCalled();
  });
});

// Each pair: a test that ends on a pushed page, then one that opens the app at its root. The
// second must find the garden, whatever the first left behind (see `isAnActStillRunning`).
describe('isolation between tests', () => {
  beforeEach(() => store({ onboardingCompleted: true }));

  it('ends on a page pushed inside a tab', async () => {
    const app = await openApp('/friends');
    await fireEvent.press(await screen.findByRole('button', { name: INVITE }));
    await waitFor(() => expect(app.getPathname()).toBe('/friends/add'));
  });

  it('then opens on the garden', async () => {
    const app = await openApp();
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(app.getPathname()).toBe('/');
  });

  it('ends on a page pushed on the root stack, over the tabs', async () => {
    const app = await openApp('/quran');
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Commencer Al-Fatiha, page 1' }),
    );
    await waitFor(() => expect(app.getPathname()).toBe('/reader/1'));
  });

  it('then opens on the garden as well', async () => {
    const app = await openApp();
    await waitFor(() => expect(app.getSegments()).toEqual(['(tabs)']));
    expect(app.getPathname()).toBe('/');
  });
});

// Last on purpose: it loads the root layout a second time, apart from the app under test.
describe('launch screen', () => {
  it('is kept until the app is ready, from the moment the app is loaded', () => {
    jest.isolateModules(() => {
      const splash = jest.requireMock<typeof SplashScreen>('expo-splash-screen');
      jest.mocked(splash.preventAutoHideAsync).mockClear();
      jest.requireActual('@/app/_layout');
      expect(splash.preventAutoHideAsync).toHaveBeenCalledTimes(1);
    });
  });
});
