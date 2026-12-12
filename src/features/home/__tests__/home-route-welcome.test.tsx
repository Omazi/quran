/**
 * The invitation to create an account on the home route (D118): it rises after the first page
 * read, at the next opening of the app, never when the home is opened from "Créer mon jardin"
 * (`?welcome=1`), and only in a build whose `accountInvitation` flag is on. Since the account flow
 * exists (docs/design/compte), the invitation is its first state, drawn by the host the root
 * layout mounts (rendered here beside the route).
 */
import asyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';

import HomeRoute from '@/app/(tabs)/index';
import { AccountFlowHost, closeAccountFlow } from '@/features/account';
import { deviceLocalDate } from '@/features/home';
import { demoForTest, withStore } from '@/features/friends/test-support/demo';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { ACCOUNT_INVITATION_DELAY_MS, ACCOUNT_INVITATION_SEEN_KEY } from '../account-invitation';

/** The home after the first day (D150): before it, the home tells the first day instead. */
const AFTER_FIRST_DAY = { onboardingCompleted: true } as const;

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockParams: Record<string, string> = {};
let mockFlag = false;
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: { features: { accountInvitation: mockFlag } } };
    },
  },
}));

let appStateHandlers: ((state: AppStateStatus) => void)[] = [];

beforeEach(async () => {
  appStateHandlers = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, handler) => {
    if (event === 'change') appStateHandlers.push(handler as (state: AppStateStatus) => void);
    return { remove: jest.fn() };
  });
  mockParams = {};
  mockFlag = false;
  jest.clearAllMocks();
  await asyncStorage.clear();
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
});

afterEach(async () => {
  jest.restoreAllMocks();
  closeAccountFlow();
  jest.useRealTimers();
  await resetDeviceConditions();
});

/** One page counted before this opening of the app: the person has a garden to keep. */
function journalWithOnePage(): ReadingJournal {
  return recordPageRead(EMPTY_JOURNAL, { page: 1, date: deviceLocalDate(new Date()) });
}

async function renderHome(journal: ReadingJournal = EMPTY_JOURNAL) {
  const { store: social, demo } = demoForTest();
  const appStore = createTestAppStore({ journal, settings: AFTER_FIRST_DAY });
  await showLanguage('fr');
  await render(
    withStore(
      social,
      <AppStoreProvider store={appStore}>
        <HomeRoute />
        <AccountFlowHost
          appearance="light"
          veil={0.86}
          isEnabled
          wiring={{ service: null, profiles: null }}
        />
      </AppStoreProvider>,
    ),
  );
  return { demo, appStore };
}

async function letTheGardenSettle(ms = ACCOUNT_INVITATION_DELAY_MS) {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  // In steps: the garden is shown, and the delay starts, only once the home model has answered.
  for (let elapsed = 0; elapsed < ms; elapsed += 250) {
    await act(async () => {
      jest.advanceTimersByTime(Math.min(250, ms - elapsed));
    });
  }
  await act(async () => {
    await Promise.resolve();
  });
}

async function changeAppState(state: AppStateStatus) {
  await act(async () => {
    appStateHandlers.forEach((handler) => handler(state));
  });
}

describe('the home opened from "Créer mon jardin" (?welcome=1), nothing read yet', () => {
  it('shows the new garden and no invitation: the person has not seen their garden yet', async () => {
    mockParams = { welcome: '1' };
    mockFlag = true;
    await renderHome();
    expect(screen.getByRole('image', { name: /^Terre nue/ })).toBeOnTheScreen();
    await letTheGardenSettle(60_000);
    expect(screen.getByTestId('home')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Ton jardin est prêt.' })).toBeNull();
    expect(await asyncStorage.getItem(ACCOUNT_INVITATION_SEEN_KEY)).toBeNull();
  });

  it('shows no invitation either when a page is read in this opening and the home is back', async () => {
    mockParams = { welcome: '1' };
    mockFlag = true;
    const { appStore } = await renderHome();
    await act(async () => {
      appStore.getState().recordPageRead({ page: 1, date: deviceLocalDate(new Date()) });
    });
    await letTheGardenSettle(60_000);
    expect(screen.queryByRole('header', { name: 'Ton jardin est prêt.' })).toBeNull();
  });
});

describe('the home at the next opening, after a page was read', () => {
  it('shows the invitation over the garden at a new launch, once', async () => {
    mockFlag = true;
    await renderHome(journalWithOnePage());
    expect(screen.queryByRole('header', { name: 'Ton jardin est prêt.' })).toBeNull();
    await letTheGardenSettle();
    expect(screen.getByRole('header', { name: 'Ton jardin est prêt.' })).toBeOnTheScreen();
    expect(await asyncStorage.getItem(ACCOUNT_INVITATION_SEEN_KEY)).toBe('1');
  });

  it('shows it when the app comes back from the background after the page was read', async () => {
    mockFlag = true;
    const { appStore } = await renderHome();
    await act(async () => {
      appStore.getState().recordPageRead({ page: 1, date: deviceLocalDate(new Date()) });
    });
    await letTheGardenSettle(60_000);
    expect(screen.queryByRole('header', { name: 'Ton jardin est prêt.' })).toBeNull();
    await changeAppState('background');
    await changeAppState('active');
    await letTheGardenSettle();
    expect(screen.getByRole('header', { name: 'Ton jardin est prêt.' })).toBeOnTheScreen();
  });

  it('leads the e-mail way to the sign-up form of the account flow, over the same garden', async () => {
    mockFlag = true;
    await renderHome(journalWithOnePage());
    await letTheGardenSettle();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuer avec un e-mail' }));
    expect(screen.getByRole('header', { name: 'Crée ton compte' })).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('shows nothing while the flag is off, as in the TestFlight build', async () => {
    mockFlag = false;
    await renderHome(journalWithOnePage());
    await letTheGardenSettle(60_000);
    expect(screen.getByTestId('home')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Ton jardin est prêt.' })).toBeNull();
    expect(await asyncStorage.getItem(ACCOUNT_INVITATION_SEEN_KEY)).toBeNull();
  });

  it('does not depend on the parameter of the route', async () => {
    mockParams = { welcome: '0' };
    mockFlag = true;
    await renderHome(journalWithOnePage());
    await letTheGardenSettle();
    expect(screen.getByRole('header', { name: 'Ton jardin est prêt.' })).toBeOnTheScreen();
  });
});
