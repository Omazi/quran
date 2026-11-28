import * as Linking from 'expo-linking';
import { useCallback, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, StyleSheet } from 'react-native';

import { parseAuthLink } from '@/data/auth';
import { useAppStore } from '@/store';
import { glassVeilMinimum, useReducedMotion } from '@/ui';

import { AccountFlowView } from './account-flow-view';
import { accountPreview } from './account-preview';
import {
  closeAccountFlow,
  openAccountFlow,
  useAccountFlowRequest,
  type AccountEntry,
} from './flow-store';
import { useAccountFlow } from './use-account-flow';
import type { PseudoChecker } from './use-pseudo-field';
import { deviceAccountWiring, type AccountWiring } from './wiring';

export interface AccountFlowHostProps {
  /** The appearance of the sky over the garden: the night glass at night (maquette-wow). */
  readonly appearance: 'light' | 'dark';
  /** The opacity of the glass's tint where the app draws it. */
  readonly veil: number;
  /** False while the launch animation still covers the app: nothing opens over it. */
  readonly isEnabled: boolean;
  /** Defaults to this phone's account (`deviceAccountWiring`); tests give their own. */
  readonly wiring?: AccountWiring;
}

/** The Mail app on an iPhone; elsewhere there is no app to open for every mailbox. */
function openMailApp(): void {
  void Linking.openURL('message://').catch(() => undefined);
}

/**
 * The links of Supabase's e-mails (reset, confirmation), from a cold start or while the app is
 * open: they open the account flow on their step (docs/design/compte, states 15 and 16).
 */
function useAuthLinks(): void {
  useEffect(() => {
    const open = (url: string | null) => {
      if (url !== null && parseAuthLink(url) !== null) openAccountFlow({ kind: 'link', url });
    };
    void Linking.getInitialURL()
      .then(open)
      .catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => open(url));
    return () => subscription.remove();
  }, []);
}

/** Whether the keyboard is on the screen: the panel then runs up to the top (mockup `.full`). */
function useKeyboardUp(): boolean {
  const [isUp, setUp] = useState(false);
  useEffect(() => {
    const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subscriptions = [
      Keyboard.addListener(show, () => setUp(true)),
      Keyboard.addListener(hide, () => setUp(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return isUp;
}

/**
 * The account flow over whatever screen is showing, one at a time (sheets.md › Best practices:
 * one sheet at a time). It opens from the choice after the introduction, from the Proches tab,
 * from the settings, or from the link of an e-mail.
 */
export function AccountFlowHost({ appearance, veil, isEnabled, wiring }: AccountFlowHostProps) {
  useAuthLinks();
  const request = useAccountFlowRequest();
  // The photographs of the states on the web (development and test builds only).
  const preview = accountPreview?.readAccountPreview() ?? null;
  if (preview !== null && accountPreview !== null) {
    return <accountPreview.AccountPreview state={preview.state} sky={preview.sky} />;
  }
  if (!isEnabled || request.entry === null) return null;
  return (
    <OpenAccountFlow
      key={request.opening}
      entry={request.entry}
      appearance={appearance}
      // The account panel is the thick glass of its mockup, whatever the sky (`.panel`).
      veil={Math.max(veil, glassVeilMinimum.accountPanel[appearance])}
      wiring={wiring ?? deviceAccountWiring()}
    />
  );
}

function OpenAccountFlow({
  entry,
  appearance,
  veil,
  wiring,
}: {
  entry: AccountEntry;
  appearance: 'light' | 'dark';
  veil: number;
  wiring: AccountWiring;
}) {
  const reducedMotion = useReducedMotion();
  const isKeyboardUp = useKeyboardUp();
  const isGenderAsked = useAppStore((state) => state.settings.genderAsked);
  const setGender = useAppStore((state) => state.setGender);
  const { service, profiles } = wiring;
  // The Proches tab and the sync read the session of the phone; it tells them itself
  // (`AnonymousAuth.subscribe`). Nothing more to do here.
  const onAccountChanged = useCallback(() => undefined, []);
  const { model, actions } = useAccountFlow({
    entry,
    service,
    profiles,
    isGenderAsked,
    setGender,
    onClose: closeAccountFlow,
    onAccountChanged,
  });
  const checker: PseudoChecker | null = profiles;
  return (
    <Modal
      transparent
      visible
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={actions.back}
      statusBarTranslucent
      testID="account-flow"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}
      >
        <AccountFlowView
          model={model}
          actions={actions}
          appearance={appearance}
          veil={veil}
          isKeyboardUp={isKeyboardUp}
          checker={checker}
          onOpenMail={Platform.OS === 'ios' ? openMailApp : null}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
