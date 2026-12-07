import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  openAccountFlow,
  useAccountFlowRequest,
  useOpening,
  type AppStateSource,
} from '@/features/account';
import { useSession } from '@/features/friends';
import { isLaunchCovering, onLaunchUncovered } from '@/features/launch/launch-session';
import { useOptionalAppStore, type KeyValueStorage } from '@/store';

import { ACCOUNT_INVITATION_MOMENT, type AccountInvitationMoment } from './config';
import { useIsContemplating } from './contemplation';
import { useGardenMomentBusy } from './garden-moment';

/** Remembered as soon as the invitation is shown: it is offered once. */
export const ACCOUNT_INVITATION_SEEN_KEY = 'account-invitation-seen';

/**
 * The garden appears first and is seen for a moment; the sheet rises over it after this long
 * (`ACCOUNT_INVITATION_MOMENT`, the one setting of the moment).
 */
export const ACCOUNT_INVITATION_DELAY_MS = ACCOUNT_INVITATION_MOMENT.delayMs;

/**
 * The feature flag `accountInvitation` of app.json (`expo.extra.features`): true only when it is
 * a real `true`. It stays false while Supabase's sign-in providers are not set up
 * (docs/AUTH-SETUP.md): the owner does not ship a feature that cannot work, so the sheet exists
 * and is tested but is not shown to anyone.
 */
export function readAccountInvitationFlag(extra: unknown): boolean {
  if (typeof extra !== 'object' || extra === null) return false;
  const { features } = extra as { features?: unknown };
  if (typeof features !== 'object' || features === null) return false;
  return (features as { accountInvitation?: unknown }).accountInvitation === true;
}

/** The flag of this build. */
export function isAccountInvitationEnabled(): boolean {
  return readAccountInvitationFlag(Constants.expoConfig?.extra);
}

/**
 * The device's storage, loaded when the invitation first needs it rather than with the module
 * (as the garden hint does): where it does not exist, the invitation is simply not shown.
 */
export function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

export interface AccountInvitationTiming {
  /** The home was opened with `?welcome=1`, from "Créer mon jardin" (the first-launch moments). */
  readonly requested: boolean;
  /** The garden is on the screen. */
  readonly gardenShown: boolean;
  /**
   * The opening of the app began with at least one page counted (`useOpening`, D118): what
   * `next-opening` waits for.
   */
  readonly hasGarden?: boolean;
  /** The app is in front, not in the background nor under a system alert. */
  readonly isForeground?: boolean;
  /**
   * Nothing else holds the garden: no moment of the garden, no other sheet, nothing contemplated,
   * no account flow open. A layer never rises over another.
   */
  readonly isQuiet?: boolean;
  /** Nobody is signed in: someone who is has nothing to be invited to. */
  readonly isSignedOut: boolean;
  readonly storage: KeyValueStorage | null;
  readonly delayMs?: number;
  /** What the delay waits for first (`ACCOUNT_INVITATION_MOMENT.after`). */
  readonly after?: AccountInvitationMoment['after'];
}

/**
 * Whether the launch's water (the threshold, D113) still covers the garden, followed: the launch
 * says when it starts to open (`onLaunchUncovered`).
 */
function useWaterCovering(isFollowed: boolean): boolean {
  const isCovering = useSyncExternalStore(onLaunchUncovered, isLaunchCovering);
  return isFollowed && isCovering;
}

/**
 * Whether the invitation is open (D118). At the next opening after the first page read
 * (`after: 'next-opening'`): the opening began with a page counted, the app is in front, the garden
 * is shown and quiet, the launch's water has opened, nobody is signed in and it was never seen,
 * after `delayMs`. With the first-launch moments (`home-shown`, `water-opened`) the home must
 * instead have been requested for a new garden (`?welcome=1`). It is remembered as seen the moment
 * it opens, and `dismiss` closes it for good. An unreadable storage means no invitation rather
 * than one at every launch.
 */
export function useAccountInvitation({
  requested,
  gardenShown,
  hasGarden = false,
  isForeground = true,
  isQuiet = true,
  isSignedOut,
  storage,
  delayMs = ACCOUNT_INVITATION_DELAY_MS,
  after = ACCOUNT_INVITATION_MOMENT.after,
}: AccountInvitationTiming): { readonly isOpen: boolean; readonly dismiss: () => void } {
  // undefined while the storage answers, then whether the invitation was seen before.
  const [wasSeen, setWasSeen] = useState<boolean | undefined>(undefined);
  const [isOpen, setOpen] = useState(false);
  // Once opened in this session, never again, whatever the home asks.
  const hasOpened = useRef(false);

  useEffect(() => {
    if (storage === null) return undefined;
    let isCurrent = true;
    storage.getItem(ACCOUNT_INVITATION_SEEN_KEY).then(
      (value) => {
        if (isCurrent) setWasSeen(value !== null);
      },
      () => {
        if (isCurrent) setWasSeen(true);
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [storage]);

  const isNextOpening = after === 'next-opening';
  const isWaterCovering = useWaterCovering(after !== 'home-shown');
  // The first launch's moments need `?welcome=1`; the next opening needs a garden to keep.
  const isAsked = isNextOpening ? hasGarden && isForeground && isQuiet : requested;
  const isDue = isAsked && gardenShown && isSignedOut && wasSeen === false && !isWaterCovering;
  useEffect(() => {
    if (!isDue || hasOpened.current) return undefined;
    const timer = setTimeout(() => {
      hasOpened.current = true;
      storage?.setItem(ACCOUNT_INVITATION_SEEN_KEY, '1').catch(() => undefined);
      setOpen(true);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [isDue, delayMs, storage]);

  const dismiss = useCallback(() => setOpen(false), []);
  // Signing in closes it too: the person has what the invitation offered.
  return { isOpen: isOpen && isSignedOut, dismiss };
}

export interface AccountInvitationProps {
  /** The feature flag; defaults to this build's (`isAccountInvitationEnabled`). */
  readonly enabled?: boolean;
  /** The home was opened with `?welcome=1` (only the first-launch moments read it). */
  readonly requested: boolean;
  /** The garden is on the screen. */
  readonly gardenShown: boolean;
  /**
   * At least one page has been counted; defaults to the journal of the app's store. Read at the
   * start of each opening (`useOpening`): a page counted during an opening makes the next opening
   * one with a garden to keep.
   */
  readonly hasReadAPage?: boolean;
  /** Nothing else of the home holds the garden (no finished hizb waiting to rise); defaults to true. */
  readonly isHomeFree?: boolean;
  /** The state of the app; defaults to React Native's `AppState`. Tests give their own. */
  readonly appState?: AppStateSource;
  /**
   * Opens the account flow on its choice (docs/design/compte, state 01). Defaults to the app's
   * (`openAccountFlow`); tests give their own.
   */
  readonly onOpen?: () => void;
  /** Where "seen" is kept; defaults to the device's. */
  readonly storage?: KeyValueStorage | null;
  readonly delayMs?: number;
  /** When it rises; defaults to the app's one setting (`ACCOUNT_INVITATION_MOMENT`). */
  readonly moment?: AccountInvitationMoment;
}

/**
 * The invitation to create an account, over the new garden (docs/specs/account-invitation.md):
 * since the account flow exists (docs/design/compte), it opens the flow on its choice, "Ton
 * jardin est prêt.", the same words and buttons the sheet had, with the e-mail now inside.
 * Nothing at all happens while the flag is off: not even a look at the session.
 */
export function AccountInvitation({
  enabled = isAccountInvitationEnabled(),
  ...props
}: AccountInvitationProps) {
  return enabled ? <EnabledAccountInvitation {...props} /> : null;
}

// The invitation's own title, « Ton jardin est prêt. » (D118, D129).
const openChoice = () => openAccountFlow({ kind: 'choice', isInvitation: true });

function EnabledAccountInvitation({
  requested,
  gardenShown,
  hasReadAPage,
  isHomeFree = true,
  appState,
  onOpen = openChoice,
  storage,
  delayMs,
  moment = ACCOUNT_INVITATION_MOMENT,
}: Omit<AccountInvitationProps, 'enabled'>) {
  const session = useSession();
  const [deviceStorage] = useState(() => (storage === undefined ? deviceStorageOrNull() : storage));
  // A page has counted when the journal is not empty; without the app's store (a test), none.
  const hasJournal = useOptionalAppStore((state) => state.journal.length > 0, false);
  const opening = useOpening(hasReadAPage ?? hasJournal, appState);
  // A layer never rises over another: the garden's moment and its words, a sheet of the home, the
  // contemplated garden, an account flow already open.
  const isMomentBusy = useGardenMomentBusy(moment.afterMomentMs);
  const isContemplating = useIsContemplating();
  const isFlowOpen = useAccountFlowRequest().entry !== null;
  const { isOpen, dismiss } = useAccountInvitation({
    requested,
    gardenShown,
    hasGarden: opening.hasGarden,
    isForeground: opening.isForeground,
    isQuiet: isHomeFree && !isMomentBusy && !isContemplating && !isFlowOpen,
    // The anonymous account of the phone is no account the person chose: they are still invited.
    isSignedOut:
      session.status === 'signed-out' ||
      (session.status === 'signed-in' && session.session.provider === 'anonymous'),
    storage: deviceStorage,
    delayMs: delayMs ?? moment.delayMs,
    after: moment.after,
  });
  // The choice is the first state of the account flow, over this garden: it opens once, and the
  // flow keeps it from then on ("Plus tard" closes it for good, as the sheet did).
  useEffect(() => {
    if (!isOpen) return;
    onOpen();
    dismiss();
  }, [isOpen, onOpen, dismiss]);
  return null;
}
