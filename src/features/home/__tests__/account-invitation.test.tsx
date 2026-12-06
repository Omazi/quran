/**
 * The account invitation over a new garden (docs/specs/account-invitation.md): when it opens, that
 * it opens once, and that it stays shut while the sign-in providers are not set up.
 */
import { act, render } from '@testing-library/react-native';
import type { AppStateStatus } from 'react-native';
import { createMemoryStorage } from '@/data/storage';
import { closeAccountFlow, openAccountFlow, type AppStateSource } from '@/features/account';
import { demoForTest, withStore } from '@/features/friends/test-support/demo';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import type { KeyValueStorage } from '@/store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import appJson from '../../../../app.json';

import { resetLaunchSession, setLaunchCovering } from '@/features/launch/launch-session';
import { NEVER, launchMoments, thresholdPlan } from '@/features/launch/launch-timeline';

import { ACCOUNT_INVITATION_MOMENT, type AccountInvitationMoment } from '../config';
import { noteGardenMoment, resetGardenMoment } from '../garden-moment';
import { setContemplating } from '../contemplation';
import {
  ACCOUNT_INVITATION_DELAY_MS,
  ACCOUNT_INVITATION_SEEN_KEY,
  AccountInvitation,
  readAccountInvitationFlag,
  type AccountInvitationProps,
} from '../account-invitation';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

afterEach(async () => {
  jest.useRealTimers();
  closeAccountFlow();
  setContemplating(false);
  resetGardenMoment();
  await resetDeviceConditions();
});

/** The moment of the first launch, before D118: 0.8 s after the new garden is shown. */
const HOME_SHOWN: AccountInvitationMoment = {
  after: 'home-shown',
  delayMs: 800,
  afterMomentMs: 0,
};

describe('the accountInvitation feature flag', () => {
  it('is on only when app.json extra says so with a real true', () => {
    expect(readAccountInvitationFlag({ features: { accountInvitation: true } })).toBe(true);
    expect(readAccountInvitationFlag({ features: { accountInvitation: false } })).toBe(false);
    expect(readAccountInvitationFlag({ features: { accountInvitation: 'true' } })).toBe(false);
    expect(readAccountInvitationFlag({ features: {} })).toBe(false);
    expect(readAccountInvitationFlag({})).toBe(false);
    expect(readAccountInvitationFlag(undefined)).toBe(false);
    expect(readAccountInvitationFlag(null)).toBe(false);
    expect(readAccountInvitationFlag('on')).toBe(false);
  });

  // On since 27 November 2026 (owner: "ne cache rien du tout"): its buttons say "Bientôt
  // disponible" until the providers are set up (docs/AUTH-SETUP.md).
  it('is on in app.json: the owner sees every screen while he tests', () => {
    expect(appJson.expo.extra.features.accountInvitation).toBe(true);
  });
});

async function settle() {
  // Lets the promise of the storage answer.
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function renderInvitation(props: Partial<AccountInvitationProps> = {}) {
  const { demo, store } = demoForTest();
  const storage: KeyValueStorage = props.storage ?? createMemoryStorage();
  const onOpen = props.onOpen ?? jest.fn();
  await showLanguage('fr');
  await render(
    withStore(
      store,
      <AccountInvitation
        enabled
        requested
        gardenShown
        moment={HOME_SHOWN}
        storage={storage}
        {...props}
        onOpen={onOpen}
      />,
    ),
  );
  await settle();
  return { demo, store, storage, onOpen };
}

async function waitForTheGarden() {
  await act(async () => {
    jest.advanceTimersByTime(HOME_SHOWN.delayMs);
  });
  await settle();
}

describe('when the invitation opens', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }),
  );

  // Since the account flow exists (docs/design/compte), the invitation opens its choice
  // (state 01, "Ton jardin est prêt.") instead of a sheet of its own.
  it('with the first-launch moment, opens the account flow 0.8 seconds after the garden is shown', async () => {
    const { onOpen } = await renderInvitation();
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(HOME_SHOWN.delayMs - 1);
    });
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('never opens while the flag is off, and remembers nothing', async () => {
    const { storage, onOpen } = await renderInvitation({ enabled: false });
    await waitForTheGarden();
    expect(onOpen).not.toHaveBeenCalled();
    expect(await storage.getItem(ACCOUNT_INVITATION_SEEN_KEY)).toBeNull();
  });

  it('never opens when the home was not opened from "Créer mon jardin"', async () => {
    const { onOpen } = await renderInvitation({ requested: false });
    await waitForTheGarden();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('waits for the garden: nothing rises over a screen that is not ready', async () => {
    const { onOpen } = await renderInvitation({ gardenShown: false });
    await waitForTheGarden();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not open for someone who is already signed in', async () => {
    const { demo, store } = demoForTest();
    const onOpen = jest.fn();
    await demo.auth.signInWithApple();
    await showLanguage('fr');
    await render(
      withStore(
        store,
        <AccountInvitation
          enabled
          requested
          moment={HOME_SHOWN}
          gardenShown
          onOpen={onOpen}
          storage={createMemoryStorage()}
        />,
      ),
    );
    await settle();
    await waitForTheGarden();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens once: it is remembered as seen as soon as it is shown', async () => {
    const { storage, onOpen } = await renderInvitation();
    await waitForTheGarden();
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(await storage.getItem(ACCOUNT_INVITATION_SEEN_KEY)).toBe('1');
  });

  it('does not open again at a later launch', async () => {
    const storage = createMemoryStorage({ [ACCOUNT_INVITATION_SEEN_KEY]: '1' });
    const { onOpen } = await renderInvitation({ storage });
    await waitForTheGarden();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not open when the storage cannot be read: no invitation rather than one every time', async () => {
    const storage = {
      getItem: () => Promise.reject(new Error('disk')),
      setItem: () => Promise.resolve(),
      removeItem: () => Promise.resolve(),
    };
    const { onOpen } = await renderInvitation({ storage });
    await waitForTheGarden();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not open again when the garden leaves the screen and returns (the reader opens over it)', async () => {
    const { store } = demoForTest();
    const storage = createMemoryStorage();
    const onOpen = jest.fn();
    await showLanguage('fr');
    const tree = (gardenShown: boolean) =>
      withStore(
        store,
        <AccountInvitation
          enabled
          requested
          moment={HOME_SHOWN}
          gardenShown={gardenShown}
          onOpen={onOpen}
          storage={storage}
        />,
      );
    const view = await render(tree(true));
    await settle();
    await waitForTheGarden();
    await view.rerender(tree(false));
    await view.rerender(tree(true));
    await waitForTheGarden();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('the other moments the setting can still name', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    resetLaunchSession();
  });
  afterEach(() => resetLaunchSession());

  it('home-shown rises over the threshold’s ripple: after its drop lands, before the water has opened', () => {
    // The garden is put under the water as soon as it covers the screen (D113).
    const { coveredAt, impactAt, leavesAt, endAt } = launchMoments(thresholdPlan('full'), 0, NEVER);
    const rises = coveredAt + HOME_SHOWN.delayMs;
    expect(rises).toBeGreaterThan(impactAt);
    expect(rises).toBeGreaterThan(leavesAt);
    expect(rises).toBeLessThan(endAt);
  });

  it('water-opened waits for the threshold’s water to have opened on the garden, then its delay', async () => {
    setLaunchCovering(true);
    const { onOpen } = await renderInvitation({
      moment: { ...HOME_SHOWN, after: 'water-opened', delayMs: 300 },
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      setLaunchCovering(false);
    });
    await act(async () => {
      jest.advanceTimersByTime(299);
    });
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('water-opened, with no water over the garden (no threshold played), counts its delay at once', async () => {
    const { onOpen } = await renderInvitation({
      moment: { ...HOME_SHOWN, after: 'water-opened', delayMs: 300 },
    });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('home-shown does not wait for the water', async () => {
    setLaunchCovering(true);
    const { onOpen } = await renderInvitation();
    await act(async () => {
      jest.advanceTimersByTime(HOME_SHOWN.delayMs);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

/**
 * D118: the owner's decision of 5 December 2026. The invitation rises after the first page read,
 * at the next opening of the app (a new launch, or a return to the foreground after the app was in
 * the background), once the garden is quiet.
 */
describe('the moment of the invitation: the next opening after the first page read (D118)', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    resetLaunchSession();
  });
  afterEach(() => resetLaunchSession());

  const { delayMs, afterMomentMs } = ACCOUNT_INVITATION_MOMENT;

  function fakeAppState(initial: AppStateStatus = 'active') {
    const handlers = new Set<(state: AppStateStatus) => void>();
    const source: AppStateSource & { currentState: AppStateStatus } = {
      currentState: initial,
      addEventListener: (_type, handler) => {
        handlers.add(handler);
        return { remove: () => void handlers.delete(handler) };
      },
    };
    const go = async (state: AppStateStatus) => {
      source.currentState = state;
      await act(async () => {
        handlers.forEach((handler) => handler(state));
      });
    };
    return { source, go };
  }

  async function renderOpening(props: Partial<AccountInvitationProps> = {}, app = fakeAppState()) {
    const { demo, store } = demoForTest();
    const storage: KeyValueStorage = props.storage ?? createMemoryStorage();
    const onOpen = props.onOpen ?? jest.fn();
    await showLanguage('fr');
    const tree = (override: Partial<AccountInvitationProps> = {}) =>
      withStore(
        store,
        <AccountInvitation
          enabled
          requested={false}
          gardenShown
          appState={app.source}
          storage={storage}
          {...props}
          {...override}
          onOpen={onOpen}
        />,
      );
    const view = await render(tree());
    await settle();
    const wait = async (ms: number) => {
      await act(async () => {
        jest.advanceTimersByTime(ms);
      });
    };
    return { demo, store, storage, onOpen, app, wait, view, tree };
  }

  it('is the setting of the app, and waits for the water as « water-opened » does', () => {
    expect(ACCOUNT_INVITATION_MOMENT.after).toBe('next-opening');
    expect(ACCOUNT_INVITATION_DELAY_MS).toBe(delayMs);
    expect(delayMs).toBeGreaterThan(0);
    expect(afterMomentMs).toBeGreaterThan(0);
  });

  it('never rises when nothing has been read, however long the garden is shown', async () => {
    const { onOpen, wait } = await renderOpening({ hasReadAPage: false });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('never rises on the first day over the first launch: « Créer mon jardin » opens the home with nothing read', async () => {
    const { onOpen, wait } = await renderOpening({ hasReadAPage: false, requested: true });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not rise when a page is read and the reader comes back to the home', async () => {
    const { onOpen, wait, view, tree } = await renderOpening({ hasReadAPage: false });
    await view.rerender(tree({ gardenShown: false })); // the reader opens over the home
    await view.rerender(tree({ gardenShown: false, hasReadAPage: true })); // a page is counted
    await view.rerender(tree({ gardenShown: true, hasReadAPage: true })); // back at the home
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('rises when the app is opened again after that page: back from the background', async () => {
    const { onOpen, wait, view, tree, app } = await renderOpening({ hasReadAPage: false });
    await view.rerender(tree({ hasReadAPage: true }));
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await app.go('background');
    await app.go('active');
    await wait(delayMs - 1);
    expect(onOpen).not.toHaveBeenCalled();
    await wait(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('rises at a new launch once a page was read before it, and only after its delay', async () => {
    const { onOpen, wait } = await renderOpening({ hasReadAPage: true });
    await wait(delayMs - 1);
    expect(onOpen).not.toHaveBeenCalled();
    await wait(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('is remembered as seen as it rises, and never rises again at the opening after', async () => {
    const { storage, onOpen, wait, app } = await renderOpening({ hasReadAPage: true });
    await wait(delayMs);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(await storage.getItem(ACCOUNT_INVITATION_SEEN_KEY)).toBe('1');
    await app.go('background');
    await app.go('active');
    await wait(20_000);
    expect(onOpen).toHaveBeenCalledTimes(1);
    // A new launch: another run of the invitation, over the same storage.
    const next = await renderOpening({ hasReadAPage: true, storage });
    await next.wait(20_000);
    expect(next.onOpen).not.toHaveBeenCalled();
  });

  it('does not rise for someone already signed in', async () => {
    const { demo, store } = demoForTest();
    await demo.auth.signInWithApple();
    await showLanguage('fr');
    const onOpen = jest.fn();
    await render(
      withStore(
        store,
        <AccountInvitation
          enabled
          requested={false}
          gardenShown
          hasReadAPage
          appState={fakeAppState().source}
          onOpen={onOpen}
          storage={createMemoryStorage()}
        />,
      ),
    );
    await settle();
    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('waits for the launch’s water to have opened on the garden', async () => {
    setLaunchCovering(true);
    const { onOpen, wait } = await renderOpening({ hasReadAPage: true });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      setLaunchCovering(false);
    });
    await wait(delayMs - 1);
    expect(onOpen).not.toHaveBeenCalled();
    await wait(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('never rises while the home is not on the screen, and counts again when it comes back', async () => {
    const { onOpen, wait, view, tree } = await renderOpening({
      hasReadAPage: true,
      gardenShown: false,
    });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await view.rerender(tree({ gardenShown: true }));
    await wait(delayMs);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('never rises during the garden’s moment (« La première eau »), nor while its words are on glass', async () => {
    const { onOpen, wait } = await renderOpening({ hasReadAPage: true });
    await wait(delayMs - 100);
    await act(async () => {
      noteGardenMoment(true);
    });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      noteGardenMoment(false);
    });
    // The words that follow the moment, then the delay of a quiet garden.
    await wait(afterMomentMs - 1);
    expect(onOpen).not.toHaveBeenCalled();
    await wait(1);
    await wait(delayMs - 1);
    expect(onOpen).not.toHaveBeenCalled();
    await wait(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('never rises over another sheet of the home (a finished hizb waiting to rise)', async () => {
    const { onOpen, wait, view, tree } = await renderOpening({
      hasReadAPage: true,
      isHomeFree: false,
    });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await view.rerender(tree({ isHomeFree: true }));
    await wait(delayMs);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('never rises over the account flow when it is already open, nor over a contemplated garden', async () => {
    const { onOpen, wait } = await renderOpening({ hasReadAPage: true });
    await act(async () => {
      openAccountFlow({ kind: 'email', mode: 'in' });
      setContemplating(true);
    });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      closeAccountFlow();
    });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      setContemplating(false);
    });
    await wait(delayMs);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('does not count its delay while the app is not in front', async () => {
    const { onOpen, wait, app } = await renderOpening({ hasReadAPage: true });
    await wait(delayMs - 100);
    await app.go('background');
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    await app.go('active');
    await wait(delayMs);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('stays shut while the flag is off, and remembers nothing', async () => {
    const { onOpen, wait, storage } = await renderOpening({ hasReadAPage: true, enabled: false });
    await wait(20_000);
    expect(onOpen).not.toHaveBeenCalled();
    expect(await storage.getItem(ACCOUNT_INVITATION_SEEN_KEY)).toBeNull();
  });
});
