import { useEffect, useState } from 'react';

import { deviceAnonymousAuth, type AccountState } from '@/data/auth';
import { useGenderedTranslation } from '@/features/gender';
import { ButtonRow, confirmAction, ListRow, ListSection, type ConfirmAction } from '@/ui';

import { openAccountFlow, useAccountFlowRequest } from './flow-store';
import { deviceAccountWiring, type AccountWiring } from './wiring';

export interface AccountSummary {
  readonly state: AccountState;
  readonly pseudo: string | null;
}

const NO_ACCOUNT: AccountSummary = { state: { kind: 'none' }, pseudo: null };

/**
 * Who the phone is signed in as, read again when the session changes and when the account flow
 * closes (a pseudo just changed).
 */
export function useAccountSummary(wiring: AccountWiring): AccountSummary | null {
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [version, setVersion] = useState(0);
  const { entry } = useAccountFlowRequest();
  const isFlowOpen = entry !== null;
  useEffect(() => deviceAnonymousAuth()?.subscribe(() => setVersion((n) => n + 1)), []);
  const hasService = wiring.service !== null;
  useEffect(() => {
    const { service, profiles } = wiring;
    if (isFlowOpen || service === null) return undefined;
    let isCurrent = true;
    void (async () => {
      const state = await service.current();
      const profile =
        state.kind === 'account' && profiles !== null
          ? await profiles.readMine().catch(() => null)
          : null;
      if (isCurrent) setSummary({ state, pseudo: profile?.pseudo ?? null });
    })();
    return () => {
      isCurrent = false;
    };
  }, [wiring, version, isFlowOpen]);
  // Without an account on this phone (the web), the way in is offered all the same: the flow
  // then says calmly that it is not ready.
  return hasService ? summary : NO_ACCOUNT;
}

const METHOD_KEY: Readonly<Record<string, 'apple' | 'google' | 'email'>> = {
  apple: 'apple',
  google: 'google',
  email: 'email',
};

/**
 * The account in the settings (settings.md › Best practices: what the system does not decide).
 * Signed in: how (sign-in-with-apple.md › Indicate when people are currently signed in), the
 * pseudo, which can be changed at any time (owner, 28 November 2026), and "Se déconnecter",
 * confirmed (the progress stays on the phone). Otherwise, the way into the account flow.
 */
export function AccountSection({
  wiring = deviceAccountWiring(),
  confirm = confirmAction,
}: {
  wiring?: AccountWiring;
  confirm?: ConfirmAction;
}) {
  const { t } = useGenderedTranslation('account');
  const summary = useAccountSummary(wiring);
  if (summary === null) return null;
  const { state, pseudo } = summary;
  if (state.kind !== 'account') {
    return (
      <ListSection title={t('settings.title')} footer={t('settings.createFooter')}>
        <ButtonRow
          variant="plain"
          label={t('settings.create')}
          onPress={() => openAccountFlow({ kind: 'choice' })}
          testID="account-settings-create"
        />
      </ListSection>
    );
  }
  const method = t(`methods.${METHOD_KEY[state.provider] ?? 'email'}`);
  const signOut = () =>
    confirm({
      title: t('settings.signOutTitle'),
      message: t('settings.signOutMessage'),
      confirmLabel: t('settings.signOut'),
      cancelLabel: t('settings.cancel'),
      isDestructive: false,
      onConfirm: () => {
        void wiring.service?.signOut();
      },
    });
  return (
    <ListSection title={t('settings.title')}>
      <ListRow
        label={t('settings.signedInWith', { method })}
        value={state.email ?? undefined}
        testID="account-settings-method"
      />
      <ListRow
        label={t('settings.pseudo')}
        value={pseudo === null ? t('settings.noPseudo') : `@${pseudo}`}
        onPress={() => openAccountFlow({ kind: 'pseudo' })}
        testID="account-settings-pseudo"
      />
      <ButtonRow
        variant="plain"
        label={t('settings.signOut')}
        onPress={signOut}
        testID="account-settings-sign-out"
      />
    </ListSection>
  );
}
