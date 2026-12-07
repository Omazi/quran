import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { GardenScene, previewGardenState, skyStateAt } from '@/features/garden';
import { SkyGradient } from '@/ui';

import { AccountFlowView } from '../account-flow-view';
import type {
  AccountFlowActions,
  AccountFlowModel,
  AccountProblemShown,
  AccountStep,
} from '../use-account-flow';
import type { PseudoField, PseudoStatus } from '../use-pseudo-field';

/**
 * The 23 states of the account mockup (docs/design/compte/README.md, "Les états"), and the choice
 * opened from Réglages (D129), drawn by the app's own screens with fixed models, to photograph
 * them next to the mockup on the web (`?accountPreview=up-used&sky=night`). Development and test
 * builds only (`account-preview.ts`): a published build does not contain this file.
 */
export const PREVIEW_STATES = [
  'choice',
  // D129: the same choice opened from Réglages, « Garde ton jardin. ».
  'choice-settings',
  'apple-loading',
  'up',
  'up-typing',
  'up-loading',
  'up-used',
  'up-weak',
  'in',
  'in-loading',
  'in-wrong',
  'in-offline',
  'forgot',
  'forgot-loading',
  'inbox',
  'new',
  'expired',
  'profile',
  'profile-checking',
  'profile-taken',
  'profile-invalid',
  'profile-short',
  'gender',
  'done',
] as const;

export type PreviewState = (typeof PREVIEW_STATES)[number];

const EMAIL = 'omar@exemple.com';
const PASSWORD = 'jardinsecret1';

const BASE: AccountFlowModel = {
  step: { name: 'choice' },
  isInvitation: true,
  email: '',
  password: '',
  strength: 'empty',
  isPasswordWeakShown: false,
  busy: null,
  problem: null,
  canSubmitEmail: false,
  canSendReset: false,
  canSaveNewPassword: false,
  resendInSeconds: 0,
  firstName: 'Omar',
  initialPseudo: 'omar.b',
  profileProblem: null,
  isProfileReady: true,
};

const UP: AccountStep = { name: 'email', mode: 'up' };
const IN: AccountStep = { name: 'email', mode: 'in' };
const FILLED = {
  email: EMAIL,
  password: PASSWORD,
  strength: 'strong' as const,
  canSubmitEmail: true,
};

function problem(name: AccountProblemShown['problem']): AccountProblemShown {
  return { problem: name, method: 'email' };
}

/** The model of each state, as the mockup shows it. */
export function previewModel(state: PreviewState): AccountFlowModel {
  switch (state) {
    case 'choice':
      return BASE;
    case 'choice-settings':
      return { ...BASE, isInvitation: false };
    case 'apple-loading':
      return { ...BASE, busy: 'apple' };
    case 'up':
      return { ...BASE, step: UP };
    case 'up-typing':
      return { ...BASE, step: UP, ...FILLED };
    case 'up-loading':
      return { ...BASE, step: UP, ...FILLED, busy: 'sign-up', canSubmitEmail: false };
    case 'up-used':
      return { ...BASE, step: UP, ...FILLED, problem: problem('email-used') };
    case 'up-weak':
      return {
        ...BASE,
        step: UP,
        email: EMAIL,
        password: 'jardin',
        strength: 'weak',
        isPasswordWeakShown: true,
      };
    case 'in':
      return { ...BASE, step: IN, ...FILLED };
    case 'in-loading':
      return { ...BASE, step: IN, ...FILLED, busy: 'sign-in', canSubmitEmail: false };
    case 'in-wrong':
      return { ...BASE, step: IN, ...FILLED, problem: problem('wrong-credentials') };
    case 'in-offline':
      return { ...BASE, step: IN, ...FILLED, problem: problem('offline') };
    case 'forgot':
      return { ...BASE, step: { name: 'forgot' }, email: EMAIL, canSendReset: true };
    case 'forgot-loading':
      return { ...BASE, step: { name: 'forgot' }, email: EMAIL, busy: 'reset' };
    case 'inbox':
      return {
        ...BASE,
        step: { name: 'inbox', reason: 'reset' },
        email: EMAIL,
        resendInSeconds: 45,
      };
    case 'new':
      return {
        ...BASE,
        step: { name: 'new-password', email: EMAIL },
        password: PASSWORD,
        strength: 'strong',
        canSaveNewPassword: true,
      };
    case 'expired':
      return { ...BASE, step: { name: 'expired' }, email: EMAIL };
    case 'profile':
    case 'profile-checking':
    case 'profile-taken':
    case 'profile-invalid':
    case 'profile-short':
      return { ...BASE, step: { name: 'profile', mode: 'setup' } };
    case 'gender':
      return { ...BASE, step: { name: 'gender' } };
    case 'done':
      return { ...BASE, step: { name: 'done' } };
  }
}

const FIELDS: Partial<Record<PreviewState, { pseudo: string; status: PseudoStatus }>> = {
  profile: { pseudo: 'omar.b', status: { kind: 'free' } },
  'profile-checking': { pseudo: 'omar.b', status: { kind: 'checking' } },
  'profile-taken': {
    pseudo: 'omar',
    status: { kind: 'taken', suggestions: ['omar.b', 'omar_27', 'omar.jardin'] },
  },
  'profile-invalid': {
    pseudo: 'omar-b',
    status: { kind: 'problem', problem: { kind: 'forbidden-character', character: '-' } },
  },
  'profile-short': {
    pseudo: 'om',
    status: { kind: 'problem', problem: { kind: 'too-short', missing: 1 } },
  },
};

const NOTHING = () => undefined;
const ACTIONS: AccountFlowActions = {
  continueWith: NOTHING,
  openEmail: NOTHING,
  changeMode: NOTHING,
  changeEmail: NOTHING,
  changePassword: NOTHING,
  leavePassword: NOTHING,
  submitEmail: NOTHING,
  signInWithSameAddress: NOTHING,
  openForgot: NOTHING,
  sendReset: NOTHING,
  resend: NOTHING,
  saveNewPassword: NOTHING,
  back: NOTHING,
  close: NOTHING,
  changeFirstName: NOTHING,
  saveProfile: async () => true,
  chooseGender: NOTHING,
};

/** The hour of the mockup's day and night shots (13:00, 21:30). */
const HOURS = { day: 13, night: 21.5 } as const;
const NEW_GARDEN = previewGardenState({ hizbCompleted: 0 });

/**
 * Reads `?accountPreview=<state>&sky=day|night` from the address (the web only), or the same text
 * kept in the page's session storage under `accountPreview` (the photographs set it: the first
 * route redirects, and the address loses its query before this module is first read).
 */
export function readAccountPreview(): { state: PreviewState; sky: 'day' | 'night' } | null {
  return ASKED;
}

function readAddress(): { state: PreviewState; sky: 'day' | 'night' } | null {
  const page = globalThis as {
    location?: { search?: string };
    sessionStorage?: { getItem(key: string): string | null };
  };
  const search = page.location?.search ?? '';
  const kept = page.sessionStorage?.getItem('accountPreview') ?? '';
  const params = new URLSearchParams(search.includes('accountPreview') ? search : kept);
  const state = params.get('accountPreview');
  if (state === null || !(PREVIEW_STATES as readonly string[]).includes(state)) return null;
  return { state: state as PreviewState, sky: params.get('sky') === 'night' ? 'night' : 'day' };
}

const ASKED = readAddress();

export function AccountPreview({ state, sky }: { state: PreviewState; sky: 'day' | 'night' }) {
  const colours = useMemo(() => skyStateAt(HOURS[sky]), [sky]);
  const fixed = FIELDS[state];
  const field: PseudoField | undefined =
    fixed === undefined
      ? undefined
      : { ...fixed, change: NOTHING, choose: NOTHING, markTaken: NOTHING };
  const appearance = sky === 'night' ? 'dark' : 'light';
  return (
    // Over the app, inside its root (a modal of the web would take the width of the page behind).
    <View style={styles.cover}>
      <View style={styles.fill}>
        <SkyGradient
          top={colours.top}
          mid={colours.mid}
          low={colours.low}
          bottom={colours.low}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.garden} pointerEvents="none">
          <GardenScene state={NEW_GARDEN} size="fill" anchor="center" />
        </View>
        <View style={StyleSheet.absoluteFill}>
          <AccountFlowView
            model={previewModel(state)}
            actions={ACTIONS}
            appearance={appearance}
            veil={appearance === 'dark' ? 0.84 : 0.86}
            isKeyboardUp={false}
            checker={null}
            onOpenMail={NOTHING}
            fixedField={field}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 },
  fill: { flex: 1 },
  garden: { position: 'absolute', top: 0, left: 0, right: 0, height: '62%' },
});
