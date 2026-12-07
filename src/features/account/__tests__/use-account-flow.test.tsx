import { act, renderHook } from '@testing-library/react-native';

import type { AccountEntry } from '../flow-store';
import {
  useAccountFlow,
  type AccountFlowOptions,
  type AccountFlowProfiles,
  type AccountFlowService,
} from '../use-account-flow';

const problem = (name: string) => Object.assign(new Error(name), { problem: name });

function fakeService(overrides: Partial<AccountFlowService> = {}): AccountFlowService {
  return {
    signUpWithEmail: jest.fn(async () => 'signed-in' as const),
    signInWithEmail: jest.fn(async () => undefined),
    continueWith: jest.fn(async () => ({ givenName: 'Omar' })),
    sendPasswordReset: jest.fn(async () => undefined),
    openAuthLink: jest.fn(async () => null),
    setNewPassword: jest.fn(async () => undefined),
    ...overrides,
  };
}

function fakeProfiles(
  mine: Awaited<ReturnType<AccountFlowProfiles['readMine']>> = null,
  save: AccountFlowProfiles['save'] = async () => undefined,
): AccountFlowProfiles {
  return { readMine: jest.fn(async () => mine), save: jest.fn(save) };
}

async function setup(options: Partial<AccountFlowOptions> & { entry?: AccountEntry } = {}) {
  const onClose = jest.fn();
  const onAccountChanged = jest.fn();
  const setGender = jest.fn();
  let now = 1_000_000;
  const hook = await renderHook(() =>
    useAccountFlow({
      entry: { kind: 'choice' },
      service: fakeService(),
      profiles: fakeProfiles(),
      isGenderAsked: false,
      setGender,
      onClose,
      onAccountChanged,
      now: () => now,
      ...options,
    }),
  );
  const flush = () => act(async () => undefined);
  return {
    ...hook,
    onClose,
    onAccountChanged,
    setGender,
    flush,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('the account flow (docs/design/compte, "Parcours")', () => {
  it('opens on the choice (state 01); "Plus tard" closes without a word', async () => {
    const { result, onClose } = await setup();
    expect(result.current.model.step).toEqual({ name: 'choice' });
    await act(() => result.current.actions.close());
    expect(onClose).toHaveBeenCalled();
  });

  // D129: « Ton jardin est prêt. » is the invitation's title (D118); opened from anywhere else,
  // the choice says what is true of a garden that may be far along.
  it('knows whether the choice is the first invitation or opened from elsewhere', async () => {
    const fromSettings = await setup();
    expect(fromSettings.result.current.model.isInvitation).toBe(false);
    const invited = await setup({ entry: { kind: 'choice', isInvitation: true } });
    expect(invited.result.current.model.isInvitation).toBe(true);
  });

  it('Apple → profile (the first name given by Apple, its pseudo) → gender → done', async () => {
    let answer: (value: { givenName: string | null }) => void = () => undefined;
    const service = fakeService({
      continueWith: jest.fn(
        () => new Promise<{ givenName: string | null }>((resolve) => (answer = resolve)),
      ),
    });
    const { result, flush, onAccountChanged, setGender } = await setup({ service });
    await act(() => result.current.actions.continueWith('apple'));
    expect(result.current.model.busy).toBe('apple'); // state 02, while Apple answers
    await act(async () => answer({ givenName: 'Omar' }));
    await flush();
    expect(service.continueWith).toHaveBeenCalledWith('apple');
    expect(onAccountChanged).toHaveBeenCalled();
    expect(result.current.model.step).toEqual({ name: 'profile', mode: 'setup' });
    expect(result.current.model.firstName).toBe('Omar');
    expect(result.current.model.initialPseudo).toBe('omar');
    await act(async () => {
      await result.current.actions.saveProfile('omar.b');
    });
    expect(result.current.model.step).toEqual({ name: 'gender' });
    await act(() => result.current.actions.chooseGender('male'));
    expect(setGender).toHaveBeenCalledWith('male');
    expect(result.current.model.step).toEqual({ name: 'done' });
  });

  it('"Continuer avec Apple" from the Proches tab opens Apple at once, over the choice', async () => {
    jest.useFakeTimers();
    try {
      const service = fakeService();
      const { result, flush } = await setup({
        entry: { kind: 'provider', method: 'apple' },
        service,
      });
      expect(result.current.model.step).toEqual({ name: 'choice' });
      await act(async () => {
        jest.advanceTimersByTime(0);
      });
      await flush();
      expect(service.continueWith).toHaveBeenCalledWith('apple');
      expect(result.current.model.step).toEqual({ name: 'profile', mode: 'setup' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('the gender step is skipped when it is known (decision 8)', async () => {
    const { result, flush } = await setup({ isGenderAsked: true });
    await act(() => result.current.actions.continueWith('google'));
    await flush();
    await act(async () => {
      await result.current.actions.saveProfile('omar.b');
    });
    expect(result.current.model.step).toEqual({ name: 'done' });
  });

  it('signing in to an account that has its pseudo goes straight to done', async () => {
    const { result, flush } = await setup({
      entry: { kind: 'email', mode: 'in' },
      profiles: fakeProfiles({ displayName: 'Omar', pseudo: 'omar' }),
      isGenderAsked: true,
    });
    await act(() => result.current.actions.changeEmail(' omar@exemple.com '));
    await act(() => result.current.actions.changePassword('jardin12'));
    expect(result.current.model.canSubmitEmail).toBe(true);
    await act(() => result.current.actions.submitEmail());
    await flush();
    expect(result.current.model.step).toEqual({ name: 'done' });
  });

  it('a placeholder name of an anonymous profile is not offered as a first name', async () => {
    const { result, flush } = await setup({
      profiles: fakeProfiles({ displayName: 'Proche', pseudo: null }),
      service: fakeService({ continueWith: async () => ({ givenName: null }) }),
    });
    await act(() => result.current.actions.continueWith('apple'));
    await flush();
    expect(result.current.model.firstName).toBe('');
    expect(result.current.model.initialPseudo).toBe('');
  });

  it('closing the sheet of Apple says nothing and stays on the choice', async () => {
    const service = fakeService({
      continueWith: async () => {
        throw problem('cancelled');
      },
    });
    const { result, flush } = await setup({ service });
    await act(() => result.current.actions.continueWith('apple'));
    await flush();
    expect(result.current.model.problem).toBeNull();
    expect(result.current.model.step).toEqual({ name: 'choice' });
  });

  it('a provider not set up is said calmly, with the way that failed, and the app is not entered', async () => {
    const service = fakeService({
      continueWith: async () => {
        throw problem('not-configured');
      },
    });
    const { result, flush, onClose } = await setup({ service });
    await act(() => result.current.actions.continueWith('google'));
    await flush();
    expect(result.current.model.problem).toEqual({ problem: 'not-configured', method: 'google' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('without an account on this phone (the web), every way says it is not ready', async () => {
    const { result } = await setup({ service: null });
    await act(() => result.current.actions.continueWith('apple'));
    expect(result.current.model.problem).toEqual({ problem: 'not-configured', method: 'apple' });
  });
});

describe('signing up with an e-mail (states 03 to 07)', () => {
  it('the button waits for an address and a password that meets the rule', async () => {
    const { result } = await setup({ entry: { kind: 'email', mode: 'up' } });
    expect(result.current.model.canSubmitEmail).toBe(false);
    await act(() => result.current.actions.changeEmail('omar@exemple.com'));
    await act(() => result.current.actions.changePassword('jardin'));
    expect(result.current.model.strength).toBe('weak');
    expect(result.current.model.isPasswordWeakShown).toBe(false); // not while typing
    await act(() => result.current.actions.leavePassword());
    expect(result.current.model.isPasswordWeakShown).toBe(true); // state 07
    await act(() => result.current.actions.changePassword('jardin12'));
    expect(result.current.model.canSubmitEmail).toBe(true);
    expect(result.current.model.isPasswordWeakShown).toBe(false);
  });

  it('a malformed address is said under its field, nothing is sent', async () => {
    const service = fakeService();
    const { result } = await setup({ entry: { kind: 'email', mode: 'up' }, service });
    await act(() => result.current.actions.changeEmail('omar@exemple'));
    await act(() => result.current.actions.changePassword('jardin12'));
    await act(() => result.current.actions.submitEmail());
    expect(result.current.model.problem?.problem).toBe('email-invalid');
    expect(service.signUpWithEmail).not.toHaveBeenCalled();
  });

  it('"e-mail déjà utilisé" keeps the address and offers to sign in with it (state 06)', async () => {
    const service = fakeService({
      signUpWithEmail: async () => {
        throw problem('email-used');
      },
    });
    const { result, flush } = await setup({ entry: { kind: 'email', mode: 'up' }, service });
    await act(() => result.current.actions.changeEmail('omar@exemple.com'));
    await act(() => result.current.actions.changePassword('jardin12'));
    await act(() => result.current.actions.submitEmail());
    await flush();
    expect(result.current.model.problem?.problem).toBe('email-used');
    await act(() => result.current.actions.signInWithSameAddress());
    expect(result.current.model.step).toEqual({ name: 'email', mode: 'in' });
    expect(result.current.model.email).toBe('omar@exemple.com');
    expect(result.current.model.problem).toBeNull();
  });

  it('no network keeps what was typed (state 11)', async () => {
    const service = fakeService({
      signInWithEmail: async () => {
        throw problem('offline');
      },
    });
    const { result, flush } = await setup({ entry: { kind: 'email', mode: 'in' }, service });
    await act(() => result.current.actions.changeEmail('omar@exemple.com'));
    await act(() => result.current.actions.changePassword('jardin12'));
    await act(() => result.current.actions.submitEmail());
    await flush();
    expect(result.current.model.problem?.problem).toBe('offline');
    expect(result.current.model.email).toBe('omar@exemple.com');
    expect(result.current.model.password).toBe('jardin12');
  });

  it('with "Confirm email" on, the inbox says to open the link, with the countdown', async () => {
    const service = fakeService({ signUpWithEmail: async () => 'confirmation-pending' as const });
    const { result, flush } = await setup({ entry: { kind: 'email', mode: 'up' }, service });
    await act(() => result.current.actions.changeEmail('omar@exemple.com'));
    await act(() => result.current.actions.changePassword('jardin12'));
    await act(() => result.current.actions.submitEmail());
    await flush();
    expect(result.current.model.step).toEqual({ name: 'inbox', reason: 'confirm' });
    expect(result.current.model.resendInSeconds).toBe(60);
  });
});

describe('the forgotten password (states 12 to 16)', () => {
  it('sends the link to the address of the form, then counts down before sending again', async () => {
    jest.useFakeTimers();
    try {
      const service = fakeService();
      const { result, flush, advance } = await setup({
        entry: { kind: 'email', mode: 'in' },
        service,
      });
      await act(() => result.current.actions.changeEmail('omar@exemple.com'));
      await act(() => result.current.actions.openForgot());
      expect(result.current.model.step).toEqual({ name: 'forgot' });
      await act(() => result.current.actions.sendReset());
      await flush();
      expect(service.sendPasswordReset).toHaveBeenCalledWith('omar@exemple.com');
      expect(result.current.model.step).toEqual({ name: 'inbox', reason: 'reset' });
      expect(result.current.model.resendInSeconds).toBe(60);
      advance(15_000);
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(result.current.model.resendInSeconds).toBe(45);
      await act(() => result.current.actions.resend());
      expect(service.sendPasswordReset).toHaveBeenCalledTimes(1); // not yet
      await act(() => result.current.actions.back());
      expect(result.current.model.step).toEqual({ name: 'forgot' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('the link opens "Nouveau mot de passe" for its address, then saves it', async () => {
    const service = fakeService({
      openAuthLink: async () => ({ kind: 'recovery' as const, email: 'omar@exemple.com' }),
    });
    const { result, flush } = await setup({
      entry: { kind: 'link', url: 'quranapp://reset-password#…' },
      service,
      profiles: fakeProfiles({ displayName: 'Omar', pseudo: 'omar' }),
      isGenderAsked: true,
    });
    await flush();
    expect(result.current.model.step).toEqual({ name: 'new-password', email: 'omar@exemple.com' });
    await act(() => result.current.actions.changePassword('nouveau12'));
    expect(result.current.model.canSaveNewPassword).toBe(true);
    await act(() => result.current.actions.saveNewPassword());
    await flush();
    expect(service.setNewPassword).toHaveBeenCalledWith('nouveau12');
    expect(result.current.model.step).toEqual({ name: 'done' });
  });

  it('an expired link says so (state 16)', async () => {
    const service = fakeService({
      openAuthLink: async () => ({ kind: 'expired' as const, path: 'reset-password' }),
    });
    const { result, flush } = await setup({
      entry: { kind: 'link', url: 'quranapp://x' },
      service,
    });
    await flush();
    expect(result.current.model.step).toEqual({ name: 'expired' });
  });
});

describe('the profile step', () => {
  it('a pseudo taken at the saving is said by the field (state 19), not as a general error', async () => {
    const profiles = fakeProfiles(null, async () => {
      throw problem('pseudo-taken');
    });
    const { result, flush } = await setup({ profiles });
    await act(() => result.current.actions.continueWith('apple'));
    await flush();
    let saved = true;
    await act(async () => {
      saved = await result.current.actions.saveProfile('omar');
    });
    expect(saved).toBe(false);
    expect(result.current.model.profileProblem).toBeNull();
    expect(result.current.model.step).toEqual({ name: 'profile', mode: 'setup' });
  });

  it('changing the pseudo from the settings closes once saved', async () => {
    const { result, onClose } = await setup({ entry: { kind: 'pseudo' } });
    expect(result.current.model.step).toEqual({ name: 'profile', mode: 'change' });
    await act(async () => {
      await result.current.actions.saveProfile('omar.b');
    });
    expect(onClose).toHaveBeenCalled();
  });
});
