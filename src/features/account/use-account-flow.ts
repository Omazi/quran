import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ACCOUNT_CONFIG,
  meetsPasswordRule,
  passwordStrength,
  pseudoBaseFromName,
  type AccountProblem,
  type PasswordStrength,
} from '@/domain/account';
import type { Gender } from '@/domain/shared/gender';
import { parseEmail } from '@/domain/social';

import type { AccountEntry } from './flow-store';

/**
 * The account flow (docs/design/compte): its steps, what is typed, what is awaited and what went
 * wrong, and the actions of its buttons. The screens only draw this model.
 *
 * Paths (README, "Parcours"): choice → Apple or Google → profile → gender → done. Choice → e-mail
 * → sign-up → profile → gender → done. Sign in → done (the first name, the pseudo and the gender
 * come back with the account; a step that is missing is asked). "Plus tard" → the garden,
 * without a message (the anonymous account of the phone keeps the progress).
 */

/** What the flow needs from the account (src/data/auth `AccountService`). */
export interface AccountFlowService {
  signUpWithEmail(email: string, password: string): Promise<'signed-in' | 'confirmation-pending'>;
  signInWithEmail(email: string, password: string): Promise<void>;
  continueWith(method: 'apple' | 'google'): Promise<{ readonly givenName: string | null }>;
  sendPasswordReset(email: string): Promise<void>;
  openAuthLink(
    url: string,
  ): Promise<
    | { readonly kind: 'recovery'; readonly email: string | null }
    | { readonly kind: 'confirmed' }
    | { readonly kind: 'expired'; readonly path: string }
    | null
  >;
  setNewPassword(password: string): Promise<void>;
}

/** What the flow needs from the profile on the server (src/data/social `AccountProfileGateway`). */
export interface AccountFlowProfiles {
  readMine(): Promise<{ readonly displayName: string; readonly pseudo: string | null } | null>;
  save(profile: { readonly displayName: string; readonly pseudo: string }): Promise<void>;
}

export type AccountStep =
  | { readonly name: 'choice' }
  | { readonly name: 'email'; readonly mode: 'up' | 'in' }
  | { readonly name: 'forgot' }
  | { readonly name: 'inbox'; readonly reason: 'reset' | 'confirm' }
  | { readonly name: 'new-password'; readonly email: string | null }
  | { readonly name: 'expired' }
  | { readonly name: 'profile'; readonly mode: 'setup' | 'change' }
  | { readonly name: 'gender' }
  | { readonly name: 'done' };

/** What is being waited for: the button that shows the activity indicator. */
export type AccountBusy =
  'apple' | 'google' | 'sign-up' | 'sign-in' | 'reset' | 'new-password' | 'profile' | 'link' | null;

export interface AccountProblemShown {
  readonly problem: AccountProblem;
  /** The way that failed, for "La connexion avec Apple n'est pas encore prête". */
  readonly method?: 'apple' | 'google' | 'email';
}

export interface AccountFlowModel {
  readonly step: AccountStep;
  /** The choice opened by the invitation of the first day (D118), not from Réglages (D129). */
  readonly isInvitation: boolean;
  readonly email: string;
  readonly password: string;
  readonly strength: PasswordStrength;
  /** The password was left (or sent) without meeting the rule: state 07. */
  readonly isPasswordWeakShown: boolean;
  readonly busy: AccountBusy;
  readonly problem: AccountProblemShown | null;
  /** The main button of the e-mail form can be pressed. */
  readonly canSubmitEmail: boolean;
  readonly canSendReset: boolean;
  readonly canSaveNewPassword: boolean;
  /** Seconds before the link can be sent again (0: now). */
  readonly resendInSeconds: number;
  /** The first name of the profile step, and its first pseudo (from the name). */
  readonly firstName: string;
  readonly initialPseudo: string;
  /** The profile step can save once the pseudo is free (or could not be checked). */
  readonly profileProblem: AccountProblemShown | null;
  /** The profile to start from is known (a change of pseudo reads it first). */
  readonly isProfileReady: boolean;
}

export interface AccountFlowActions {
  continueWith(method: 'apple' | 'google'): void;
  openEmail(mode: 'up' | 'in'): void;
  changeMode(mode: 'up' | 'in'): void;
  changeEmail(text: string): void;
  changePassword(text: string): void;
  leavePassword(): void;
  submitEmail(): void;
  /** "Se connecter avec cette adresse": the sign-in form, the address kept (state 06). */
  signInWithSameAddress(): void;
  openForgot(): void;
  sendReset(): void;
  resend(): void;
  /** Saves the new password of a reset link (state 15), then the steps that are missing. */
  saveNewPassword(): void;
  back(): void;
  /** "Plus tard", a swipe down, the close button: the flow closes, nothing is lost. */
  close(): void;
  changeFirstName(text: string): void;
  /** Saves the profile with the pseudo of the field; returns false when the pseudo was taken. */
  saveProfile(pseudo: string): Promise<boolean>;
  chooseGender(gender: Gender | null): void;
}

export interface AccountFlowOptions {
  readonly entry: AccountEntry;
  /** Null where the phone has no account at all (the web): every way answers `not-configured`. */
  readonly service: AccountFlowService | null;
  readonly profiles: AccountFlowProfiles | null;
  /** The person already answered the gender question (here, on the profile, or another phone). */
  readonly isGenderAsked: boolean;
  readonly setGender: (gender: Gender | null) => void;
  readonly onClose: () => void;
  /** Tells the rest of the app that the account changed (the Proches tab reads it again). */
  readonly onAccountChanged: () => void;
  /** Defaults to `Date.now`. */
  readonly now?: () => number;
}

/** The name the profile of an anonymous account got (src/features/friends): not a first name. */
const PLACEHOLDER_NAMES: ReadonlySet<string> = new Set(['Proche']);

function problemOf(error: unknown): AccountProblem {
  if (typeof error === 'object' && error !== null && 'problem' in error) {
    const { problem } = error as { problem: unknown };
    if (typeof problem === 'string') return problem as AccountProblem; // set by the data layer
  }
  return 'unknown';
}

function stepOfEntry(entry: AccountEntry, hasService: boolean): AccountStep {
  switch (entry.kind) {
    case 'choice':
    case 'provider':
      return { name: 'choice' };
    case 'email':
      return { name: 'email', mode: entry.mode };
    case 'pseudo':
      return { name: 'profile', mode: 'change' };
    case 'link':
      // Without an account on this phone, a link cannot be opened: as good as expired.
      return hasService ? { name: 'choice' } : { name: 'expired' };
  }
}

function isEmailWellFormed(email: string): boolean {
  try {
    parseEmail(email);
    return true;
  } catch {
    return false;
  }
}

export function useAccountFlow({
  entry,
  service,
  profiles,
  isGenderAsked,
  setGender,
  onClose,
  onAccountChanged,
  now = Date.now,
}: AccountFlowOptions): { model: AccountFlowModel; actions: AccountFlowActions } {
  const [step, setStep] = useState<AccountStep>(() => stepOfEntry(entry, service !== null));
  const [history, setHistory] = useState<readonly AccountStep[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordLeft, setPasswordLeft] = useState(false);
  const [busy, setBusy] = useState<AccountBusy>(
    entry.kind === 'link' && service !== null ? 'link' : null,
  );
  const [problem, setProblem] = useState<AccountProblemShown | null>(null);
  const [profileProblem, setProfileProblem] = useState<AccountProblemShown | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [clock, setClock] = useState(now);
  const [firstName, setFirstName] = useState('');
  const [initialPseudo, setInitialPseudo] = useState('');
  const isMounted = useRef(true);

  useEffect(
    () => () => {
      isMounted.current = false;
    },
    [],
  );

  const go = useCallback((next: AccountStep, remember = true) => {
    setStep((previous) => {
      if (remember) setHistory((list) => [...list, previous]);
      return next;
    });
    setProblem(null);
  }, []);

  /** After any sign-in or sign-up: the steps of the profile that are missing, then "done". */
  const afterSignedIn = useCallback(
    async (givenName: string | null) => {
      onAccountChanged();
      let profile: Awaited<ReturnType<AccountFlowProfiles['readMine']>> = null;
      try {
        profile = profiles === null ? null : await profiles.readMine();
      } catch {
        profile = null;
      }
      if (!isMounted.current) return;
      const knownName =
        profile !== null && !PLACEHOLDER_NAMES.has(profile.displayName) ? profile.displayName : '';
      if (profile === null || profile.pseudo === null) {
        const name = knownName !== '' ? knownName : (givenName ?? '').trim();
        setFirstName(name);
        setInitialPseudo(pseudoBaseFromName(name));
        setHistory([]);
        go({ name: 'profile', mode: 'setup' }, false);
        return;
      }
      setHistory([]);
      go(isGenderAsked ? { name: 'done' } : { name: 'gender' }, false);
    },
    [go, isGenderAsked, onAccountChanged, profiles],
  );

  /** Runs one awaited action: the button waits, a failure is shown where it belongs. */
  const run = useCallback(
    (
      kind: Exclude<AccountBusy, null>,
      work: (account: AccountFlowService) => Promise<void>,
      method?: AccountProblemShown['method'],
    ) => {
      setProblem(null);
      if (service === null) {
        setProblem({ problem: 'not-configured', method });
        return;
      }
      setBusy(kind);
      work(service).then(
        () => {
          if (isMounted.current) setBusy(null);
        },
        (error: unknown) => {
          if (!isMounted.current) return;
          setBusy(null);
          const found = problemOf(error);
          // Closing the sheet of Apple or Google is not an error: nothing is said.
          if (found !== 'cancelled') setProblem({ problem: found, method });
        },
      );
    },
    [service],
  );

  // "Continuer avec Apple" tapped elsewhere (the Proches tab): the provider's sheet opens at once.
  const providerOfEntry = entry.kind === 'provider' ? entry.method : null;
  useEffect(() => {
    if (providerOfEntry === null) return undefined;
    // After the panel's first frame: the sheet of Apple or Google rises over the choice.
    const start = setTimeout(() =>
      run(
        providerOfEntry,
        async (account) => {
          const { givenName } = await account.continueWith(providerOfEntry);
          await afterSignedIn(givenName);
        },
        providerOfEntry,
      ),
    );
    return () => clearTimeout(start);
    // Once, when the flow opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A change of pseudo from the settings starts from the profile as it is.
  const isPseudoEntry = entry.kind === 'pseudo';
  const [isProfileReady, setProfileReady] = useState(!isPseudoEntry);
  useEffect(() => {
    if (!isPseudoEntry) return;
    const read = profiles === null ? Promise.resolve(null) : profiles.readMine();
    read
      .catch(() => null)
      .then((profile) => {
        if (!isMounted.current) return;
        const name =
          profile !== null && !PLACEHOLDER_NAMES.has(profile.displayName)
            ? profile.displayName
            : '';
        setFirstName(name);
        setInitialPseudo(profile?.pseudo ?? pseudoBaseFromName(name));
        setProfileReady(true);
      });
    // Once, when the flow opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The link of an e-mail that opened the app.
  const linkUrl = entry.kind === 'link' ? entry.url : null;
  useEffect(() => {
    if (linkUrl === null || service === null) return;
    service.openAuthLink(linkUrl).then(
      async (outcome) => {
        if (!isMounted.current) return;
        setBusy(null);
        if (outcome === null) {
          onClose();
        } else if (outcome.kind === 'expired') {
          go({ name: 'expired' }, false);
        } else if (outcome.kind === 'recovery') {
          onAccountChanged();
          setEmail(outcome.email ?? '');
          go({ name: 'new-password', email: outcome.email }, false);
        } else {
          await afterSignedIn(null);
        }
      },
      (error: unknown) => {
        if (!isMounted.current) return;
        setBusy(null);
        go({ name: 'expired' }, false);
        setProblem({ problem: problemOf(error) });
      },
    );
    // Only once per link: the effect must not run again when the callbacks change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkUrl]);

  // The countdown of "Renvoyer le lien dans 0:45".
  const resendInSeconds = Math.max(0, Math.ceil((resendAt - clock) / 1000));
  useEffect(() => {
    if (resendAt <= now()) return undefined;
    const tick = setInterval(() => setClock(now()), 1000);
    return () => clearInterval(tick);
  }, [resendAt, now]);

  const typedEmail = email.trim();
  const strength = passwordStrength(password);
  // The rule of a new password is shown live: sign-up, and the new password of a reset link.
  const isUp = (step.name === 'email' && step.mode === 'up') || step.name === 'new-password';
  const isServerWeak = problem?.problem === 'weak-password';
  const isPasswordWeakShown =
    isServerWeak || (isUp && isPasswordLeft && password !== '' && !meetsPasswordRule(password));
  const canSubmitEmail =
    busy === null &&
    typedEmail !== '' &&
    (isUp ? meetsPasswordRule(password) && !isServerWeak : password !== '');

  const sendResetTo = useCallback(
    (address: string) =>
      run('reset', async (account) => {
        await account.sendPasswordReset(address);
        if (!isMounted.current) return;
        const at = now() + ACCOUNT_CONFIG.resendDelaySeconds * 1000;
        setResendAt(at);
        setClock(now());
        go({ name: 'inbox', reason: 'reset' });
      }),
    [go, now, run],
  );

  const actions: AccountFlowActions = {
    continueWith: (method) =>
      run(
        method,
        async (account) => {
          const { givenName } = await account.continueWith(method);
          await afterSignedIn(givenName);
        },
        method,
      ),
    openEmail: (mode) => go({ name: 'email', mode }),
    changeMode: (mode) => {
      setStep({ name: 'email', mode });
      setProblem(null);
    },
    changeEmail: (text) => {
      setEmail(text);
      if (problem?.problem !== 'weak-password') setProblem(null);
    },
    changePassword: (text) => {
      setPassword(text);
      setPasswordLeft(false);
      if (problem?.problem !== 'email-used') setProblem(null);
    },
    leavePassword: () => setPasswordLeft(true),
    submitEmail: () => {
      if (step.name !== 'email') return;
      if (!isEmailWellFormed(typedEmail)) {
        setProblem({ problem: 'email-invalid', method: 'email' });
        return;
      }
      if (step.mode === 'up') {
        if (!meetsPasswordRule(password)) {
          setPasswordLeft(true);
          return;
        }
        run(
          'sign-up',
          async (account) => {
            const outcome = await account.signUpWithEmail(typedEmail, password);
            if (outcome === 'confirmation-pending') {
              if (!isMounted.current) return;
              setResendAt(now() + ACCOUNT_CONFIG.resendDelaySeconds * 1000);
              setClock(now());
              go({ name: 'inbox', reason: 'confirm' });
              return;
            }
            await afterSignedIn(null);
          },
          'email',
        );
        return;
      }
      run(
        'sign-in',
        async (account) => {
          await account.signInWithEmail(typedEmail, password);
          await afterSignedIn(null);
        },
        'email',
      );
    },
    signInWithSameAddress: () => {
      setPassword('');
      setStep({ name: 'email', mode: 'in' });
      setProblem(null);
    },
    openForgot: () => go({ name: 'forgot' }),
    sendReset: () => {
      if (!isEmailWellFormed(typedEmail)) {
        setProblem({ problem: 'email-invalid', method: 'email' });
        return;
      }
      sendResetTo(typedEmail);
    },
    resend: () => {
      if (resendInSeconds > 0 || typedEmail === '') return;
      if (step.name === 'inbox' && step.reason === 'confirm') {
        run('sign-up', async (account) => {
          await account.signUpWithEmail(typedEmail, password);
          if (!isMounted.current) return;
          setResendAt(now() + ACCOUNT_CONFIG.resendDelaySeconds * 1000);
          setClock(now());
        });
        return;
      }
      run('reset', async (account) => {
        await account.sendPasswordReset(typedEmail);
        if (!isMounted.current) return;
        setResendAt(now() + ACCOUNT_CONFIG.resendDelaySeconds * 1000);
        setClock(now());
      });
    },
    saveNewPassword: () => {
      if (!meetsPasswordRule(password)) {
        setPasswordLeft(true);
        return;
      }
      run('new-password', async (account) => {
        await account.setNewPassword(password);
        await afterSignedIn(null);
      });
    },
    back: () => {
      if (busy !== null) return;
      const previous = history[history.length - 1];
      if (previous === undefined) {
        onClose();
        return;
      }
      setHistory(history.slice(0, -1));
      setStep(previous);
      setProblem(null);
    },
    close: () => {
      if (busy === 'profile') return;
      onClose();
    },
    changeFirstName: (text) => {
      setFirstName(text);
      setProfileProblem(null);
    },
    saveProfile: async (pseudo) => {
      if (profiles === null) {
        setProfileProblem({ problem: 'not-configured' });
        return true;
      }
      setBusy('profile');
      setProfileProblem(null);
      try {
        await profiles.save({ displayName: firstName.trim(), pseudo });
      } catch (error) {
        if (!isMounted.current) return true;
        setBusy(null);
        const found = problemOf(error);
        if (found === 'pseudo-taken') return false;
        setProfileProblem({ problem: found });
        return true;
      }
      if (!isMounted.current) return true;
      setBusy(null);
      onAccountChanged();
      if (step.name === 'profile' && step.mode === 'change') onClose();
      else go(isGenderAsked ? { name: 'done' } : { name: 'gender' }, false);
      return true;
    },
    chooseGender: (gender) => {
      setGender(gender);
      go({ name: 'done' }, false);
    },
  };

  return {
    model: {
      step,
      isInvitation: entry.kind === 'choice' && entry.isInvitation === true,
      email,
      password,
      strength,
      isPasswordWeakShown,
      busy,
      problem,
      canSubmitEmail,
      canSendReset: busy === null && typedEmail !== '',
      canSaveNewPassword: busy === null && meetsPasswordRule(password),
      resendInSeconds,
      firstName,
      initialPseudo,
      profileProblem,
      isProfileReady,
    },
    actions,
  };
}
