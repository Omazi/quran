/**
 * The account invitation over a new garden (docs/specs/account-invitation.md): when it opens, that
 * it opens once, and that it stays shut while the sign-in providers are not set up.
 */
import { act, render } from '@testing-library/react-native';
import { createMemoryStorage } from '@/data/storage';
import { demoForTest, withStore } from '@/features/friends/test-support/demo';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import type { KeyValueStorage } from '@/store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import appJson from '../../../../app.json';

import { resetLaunchSession, setLaunchCovering } from '@/features/launch/launch-session';
import { NEVER, launchMoments, thresholdPlan } from '@/features/launch/launch-timeline';

import { ACCOUNT_INVITATION_MOMENT } from '../config';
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
  await resetDeviceConditions();
});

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
    jest.advanceTimersByTime(ACCOUNT_INVITATION_DELAY_MS);
  });
  await settle();
}

describe('when the invitation opens', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }),
  );

  // Since the account flow exists (docs/design/compte), the invitation opens its choice
  // (state 01, "Ton jardin est prêt.") instead of a sheet of its own.
  it('opens the account flow 0.8 seconds after the garden is shown, not before', async () => {
    const { onOpen } = await renderInvitation();
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(ACCOUNT_INVITATION_DELAY_MS - 1);
    });
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(ACCOUNT_INVITATION_DELAY_MS).toBe(800);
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

describe('the moment of the invitation: one setting (D115, the owner has not chosen yet)', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    resetLaunchSession();
  });
  afterEach(() => resetLaunchSession());

  it('is today’s: 0.8 s after the new garden is shown, while the threshold’s water still opens', () => {
    expect(ACCOUNT_INVITATION_MOMENT).toEqual({ after: 'home-shown', delayMs: 800 });
    expect(ACCOUNT_INVITATION_DELAY_MS).toBe(ACCOUNT_INVITATION_MOMENT.delayMs);
  });

  it('today rises over the threshold’s ripple: after its drop lands, before the water has opened', () => {
    // The garden is put under the water as soon as it covers the screen (D113).
    const { coveredAt, impactAt, leavesAt, endAt } = launchMoments(thresholdPlan('full'), 0, NEVER);
    const rises = coveredAt + ACCOUNT_INVITATION_MOMENT.delayMs;
    expect(rises).toBeGreaterThan(impactAt);
    expect(rises).toBeGreaterThan(leavesAt);
    expect(rises).toBeLessThan(endAt);
  });

  it('can wait for the threshold’s water to have opened on the garden, then its delay', async () => {
    setLaunchCovering(true);
    const { onOpen } = await renderInvitation({
      moment: { after: 'water-opened', delayMs: 300 },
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

  it('with no water over the garden (no threshold played), counts its delay at once', async () => {
    const { onOpen } = await renderInvitation({ moment: { after: 'water-opened', delayMs: 300 } });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('as today, does not wait for the water', async () => {
    setLaunchCovering(true);
    const { onOpen } = await renderInvitation();
    await act(async () => {
      jest.advanceTimersByTime(ACCOUNT_INVITATION_MOMENT.delayMs);
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
