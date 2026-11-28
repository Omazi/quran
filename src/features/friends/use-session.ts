import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { parseEmail, signInProvidersFor, type Session, type SignInProvider } from '@/domain/social';
import { openAccountFlow } from '@/features/account';

import { refusalOf, type ShownRefusal } from './refusal';
import { useSocialStore, useSocialVersion, type SocialStore } from './social-store';
import { runFromButton, useAsync } from './use-async';

export type SessionState =
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly session: Session };

/** The session of a page of the tab: also 'failed' when the local session could not open. */
export type TabSessionState = SessionState | { readonly status: 'failed' };

/** Who is signed in, read again after every action; 'failed' when it could not be read. */
function useSessionRead(store: SocialStore): TabSessionState {
  const version = useSocialVersion(store);
  const state = useAsync(() => store.client.auth.getSession(), [store, version]);
  if (state.status === 'loading') return { status: 'loading' };
  if (state.status === 'failed') return { status: 'failed' };
  if (state.value === null) return { status: 'signed-out' };
  return { status: 'signed-in', session: state.value };
}

/** Who is signed in, read again after every action of the tab. */
export function useSession(): SessionState {
  const session = useSessionRead(useSocialStore());
  // A session that cannot be read is no session here (the profile, the home's neighbours).
  return session.status === 'failed' ? { status: 'signed-out' } : session;
}

/**
 * How the tab opens a session without a screen, or null when only the sign-in screen can.
 *
 * - The anonymous account of a real client (`friendsAnonymous`) opens by itself, even where the
 *   build shows its sign-in screen (`friendsSignIn`): the sync makes the same account at launch
 *   anyway, and the sign-in screen no longer offers « Continuer sans compte » since its ways open
 *   the account flow (also reached from the profile). If it cannot open (no network, no keychain,
 *   switched off), the demonstration takes its place (owner: "ne cache rien", gracefully).
 * - The demonstration that stands in for that account opens by itself too: nothing could sign
 *   in there, and its friends show at once, with their line.
 * - Otherwise the demonstration's invented session, only where the build shows no sign-in screen.
 */
function silentOpener(store: SocialStore): (() => Promise<unknown>) | null {
  const { client } = store;
  if (client.openSilently !== undefined) return client.openSilently;
  const standsIn = client.isDemonstration && store.notice() === 'not-connected';
  if (store.showsSignIn && !standsIn) return null;
  return openerOf(store);
}

/** How the client opens a session by itself: the anonymous account, or the demonstration's. */
function openerOf(store: SocialStore): (() => Promise<unknown>) | null {
  const { client } = store;
  if (client.openSilently !== undefined) return client.openSilently;
  return client.auth.isDemonstration ? () => client.auth.signInWithApple() : null;
}

/**
 * The session the pages of the tab work with. A person signed out is signed in at once, without
 * a screen, with the anonymous account of the phone (flag `friendsAnonymous`), or, where the build
 * shows no sign-in screen (`friendsSignIn`), in the demonstration, whose list says it is one (see
 * `silentOpener`). A real account out of reach (unreadable, or failing to open) gives way to the
 * demonstration with its calm line: never an error, an empty list or a sign-in screen for it.
 */
export function useTabSession(): TabSessionState {
  const store = useSocialStore();
  const read = useSessionRead(store);
  const client = store.client;
  // A real account that cannot be read (keychain unavailable, no network to refresh it): it may
  // well exist, so no sign-in screen; the demonstration takes its place, with its line.
  const isUnreadable = read.status === 'failed' && !client.isDemonstration && store.hasFallback;
  useEffect(() => {
    if (!isUnreadable) return;
    console.warn('The session of the Proches tab could not be read.');
    store.fallBackToDemo();
  }, [isUnreadable, store]);
  // Until the demonstration is there, the tab waits: neither a sign-in screen nor a second try.
  const session: SessionState = isUnreadable
    ? { status: 'loading' }
    : read.status === 'failed'
      ? { status: 'signed-out' }
      : read;
  // Kept for the client's life: a new function at each render would open the session again.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the client is what changes
  const open = useMemo(() => silentOpener(store), [store, client]);
  const opensByItself = open !== null;
  const isSignedOut = session.status === 'signed-out';
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => {
    if (!isSignedOut || open === null) return;
    let isCurrent = true;
    open().then(
      () => store.changed(),
      (error: unknown) => {
        console.warn('The session of the Proches tab could not open.', error);
        // A real account that cannot open (switch off in the dashboard, no network): the
        // demonstration takes its place, with one calm line, never an error screen.
        if (store.fallBackToDemo()) return;
        if (isCurrent) setHasFailed(true);
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [isSignedOut, open, store]);
  if (isSignedOut && opensByItself) return { status: hasFailed ? 'failed' : 'loading' };
  return session;
}

/** Where the e-mail way stands: not started, asking for the address, then for the code. */
export type EmailStep = 'closed' | 'address' | 'code';

export interface SignInModel {
  readonly isDemonstration: boolean;
  /** In the order the screen shows them: Apple first on iOS (docs/SECURITY.md, the stores). */
  readonly providers: readonly SignInProvider[];
  readonly emailStep: EmailStep;
  readonly email: string;
  readonly code: string;
  readonly isBusy: boolean;
  readonly refusal: ShownRefusal | null;
  /** Apple, Google and the e-mail are not set up yet: their buttons say "Bientôt disponible". */
  readonly isComingSoon: boolean;
}

export interface SignInActions {
  /** "Continuer sans compte": the anonymous account of the phone, or the demonstration. */
  continueWithoutAccount(): void;
  signInWithApple(): void;
  signInWithGoogle(): void;
  openEmail(): void;
  changeEmail(text: string): void;
  requestCode(): void;
  changeCode(text: string): void;
  signInWithEmail(): void;
}

/** The platform's sign-in rules; the web shows what an iPhone shows. */
function signInPlatform(): 'ios' | 'android' {
  return Platform.OS === 'android' ? 'android' : 'ios';
}

/**
 * The sign-in screen of the tab. In the demonstration, every way opens the same invented
 * session and nothing leaves the phone; the e-mail way still checks the address and the code with
 * the real rules (docs/specs/social.md, section 4).
 */
export function useSignIn(): { model: SignInModel; actions: SignInActions } {
  const store = useSocialStore();
  const { auth } = store.client;
  const [emailStep, setEmailStep] = useState<EmailStep>('closed');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [refusal, setRefusal] = useState<ShownRefusal | null>(null);

  const run = useCallback(
    (work: () => Promise<unknown>, onDone?: () => void, onFailed?: (error: unknown) => void) => {
      setIsBusy(true);
      setRefusal(null);
      runFromButton(
        work,
        () => {
          setIsBusy(false);
          onDone?.();
          store.changed();
        },
        (error: unknown) => {
          setIsBusy(false);
          if (onFailed === undefined) setRefusal(refusalOf(error));
          else onFailed(error);
        },
      );
    },
    [store],
  );

  // The field trims, the rules do not (src/domain/social/auth.ts, `parseEmail`).
  const typedEmail = email.trim();
  const isComingSoon = !store.providersReady;
  const comingSoon = () => setRefusal('coming-soon');
  // A real client signs in through the account flow (docs/design/compte), over this tab; the
  // demonstration keeps its invented session, where nothing leaves the phone.
  const usesAccountFlow = !auth.isDemonstration && !isComingSoon;
  const actions: SignInActions = {
    continueWithoutAccount: () => {
      const open = openerOf(store);
      if (open === null) return;
      run(open, undefined, () => {
        // As when the tab opens by itself: the demonstration rather than an error.
        if (!store.fallBackToDemo()) setRefusal('unknown');
      });
    },
    signInWithApple: () =>
      isComingSoon
        ? comingSoon()
        : usesAccountFlow
          ? openAccountFlow({ kind: 'provider', method: 'apple' })
          : run(() => auth.signInWithApple()),
    signInWithGoogle: () =>
      isComingSoon
        ? comingSoon()
        : usesAccountFlow
          ? openAccountFlow({ kind: 'provider', method: 'google' })
          : run(() => auth.signInWithGoogle()),
    openEmail: () => {
      if (isComingSoon) {
        comingSoon();
        return;
      }
      if (usesAccountFlow) {
        openAccountFlow({ kind: 'email', mode: 'up' });
        return;
      }
      setRefusal(null);
      setEmailStep('address');
    },
    changeEmail: (text) => {
      setEmail(text);
      setRefusal(null);
    },
    requestCode: () =>
      run(
        async () => auth.requestEmailCode(parseEmail(typedEmail)),
        () => setEmailStep('code'),
      ),
    changeCode: (text) => {
      setCode(text);
      setRefusal(null);
    },
    signInWithEmail: () => run(() => auth.signInWithEmail(typedEmail, code.trim())),
  };

  return {
    model: {
      isDemonstration: auth.isDemonstration,
      providers: signInProvidersFor(signInPlatform()),
      emailStep,
      email,
      code,
      isBusy,
      refusal,
      isComingSoon,
    },
    actions,
  };
}
