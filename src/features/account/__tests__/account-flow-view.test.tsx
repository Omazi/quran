import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import type { AccountService } from '@/data/auth';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { GroupedList, layout } from '@/ui';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { AccountFlowView } from '../account-flow-view';
import { AccountSection } from '../account-section';
import { PREVIEW_STATES, previewModel } from '../dev-preview/account-preview';
import { closeAccountFlow, useAccountFlowRequest } from '../flow-store';
import type { AccountFlowActions } from '../use-account-flow';

afterEach(async () => {
  closeAccountFlow();
  await resetDeviceConditions();
});

function actions(): AccountFlowActions {
  return {
    continueWith: jest.fn(),
    openEmail: jest.fn(),
    changeMode: jest.fn(),
    changeEmail: jest.fn(),
    changePassword: jest.fn(),
    leavePassword: jest.fn(),
    submitEmail: jest.fn(),
    signInWithSameAddress: jest.fn(),
    openForgot: jest.fn(),
    sendReset: jest.fn(),
    resend: jest.fn(),
    saveNewPassword: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    changeFirstName: jest.fn(),
    saveProfile: jest.fn(async () => true),
    chooseGender: jest.fn(),
  };
}

async function show(state: (typeof PREVIEW_STATES)[number], given = actions()) {
  await render(
    <AppStoreProvider store={createTestAppStore()}>
      <AccountFlowView
        model={previewModel(state)}
        actions={given}
        appearance="light"
        veil={0.86}
        isKeyboardUp={false}
        checker={null}
        onOpenMail={jest.fn()}
      />
    </AppStoreProvider>,
  );
  return given;
}

describe('the account states, drawn by the app (docs/design/compte)', () => {
  it.each(PREVIEW_STATES.filter((state) => !state.startsWith('profile')))(
    'draws %s in the three languages without a missing word',
    async (state) => {
      for (const language of ['fr', 'en', 'ar'] as const) {
        await showLanguage(language);
        await show(state);
        expect(screen.queryByText(/^(choice|up|in|errors|profile|inbox|gender)\./)).toBeNull();
      }
    },
  );

  it('sets the panel at dawn over the bare earth and its plan in gold (ui-award account, D98)', async () => {
    await showLanguage('fr');
    await show('choice');
    const hidden = { includeHiddenElements: true };
    // The dawn of the presentation's first page, its one sun, the earth and its gold plan.
    expect(screen.getByTestId('account-dawn', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('account-dawn-sun', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('account-dawn-plan', hidden)).toBeOnTheScreen();
    // A picture: VoiceOver goes straight to the panel's words.
    expect(screen.getByTestId('account-dawn', hidden)).toHaveProp(
      'accessibilityElementsHidden',
      true,
    );
    expect(screen.getByTestId('account-panel')).toBeOnTheScreen();
  });

  it('leaves the person’s own garden alone once saved: no dawn behind « sauvegardé »', async () => {
    await showLanguage('fr');
    await show('done');
    expect(screen.queryByTestId('account-dawn', { includeHiddenElements: true })).toBeNull();
  });

  it('01: Apple first, then Google, the e-mail, "Se connecter", "Plus tard"', async () => {
    await showLanguage('fr');
    const given = await show('choice');
    const names = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);
    expect(names).toEqual([
      'Continuer avec Apple',
      'Continuer avec Google',
      'Continuer avec un e-mail',
      'Se connecter',
      'Plus tard',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Continuer avec Apple' }));
    expect(given.continueWith).toHaveBeenCalledWith('apple');
    await fireEvent.press(screen.getByRole('button', { name: 'Plus tard' }));
    expect(given.close).toHaveBeenCalled();
  });

  it('02: Apple says what it does while the others wait', async () => {
    await showLanguage('fr');
    await show('apple-loading');
    const apple = screen.getByTestId('account-apple');
    expect(apple.props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByText('Connexion…')).toBeOnTheScreen();
    expect(screen.getByTestId('account-google').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('06: the address already used offers to sign in with it', async () => {
    await showLanguage('fr');
    const given = await show('up-used');
    expect(screen.getByText('Cette adresse a déjà un compte.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Se connecter avec cette adresse' }));
    expect(given.signInWithSameAddress).toHaveBeenCalled();
  });

  it('07: the gauge says "Trop faible" in words, and the button cannot be pressed', async () => {
    await showLanguage('fr');
    await show('up-weak');
    expect(screen.getByTestId('account-meter').props.accessibilityValue).toEqual({
      text: 'Trop faible',
    });
    expect(screen.getByTestId('account-submit').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('10 and 11: the wrong pair under the password; no network in a box, "Réessayer"', async () => {
    await showLanguage('fr');
    await show('in-wrong');
    expect(screen.getByText('L’e-mail ou le mot de passe ne correspond pas.')).toBeOnTheScreen();
    await show('in-offline');
    expect(screen.getByText('Pas de connexion à Internet')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeOnTheScreen();
  });

  it('14: the address in the sentence, the countdown, the junk folder', async () => {
    await showLanguage('fr');
    await show('inbox');
    expect(screen.getByText('omar@exemple.com')).toBeOnTheScreen();
    expect(screen.getByText('Renvoyer le lien dans 0:45')).toBeOnTheScreen();
    expect(screen.getByText('Rien reçu ? Regarde dans les indésirables.')).toBeOnTheScreen();
  });

  it('the back button and the eye are 44 points, and named for VoiceOver', async () => {
    await showLanguage('fr');
    await show('in');
    const back = screen.getByRole('button', { name: 'Retour' });
    expect(back).toHaveStyle({ width: layout.touchTarget, height: layout.touchTarget });
    expect(screen.getByRole('button', { name: 'Afficher le mot de passe' })).toHaveStyle({
      width: layout.touchTarget,
    });
  });

  it('22: the example line, and three answers', async () => {
    await showLanguage('fr');
    const given = await show('gender');
    expect(
      screen.getByText('Par exemple : « Tu t’es arrêté » ou « Tu t’es arrêtée ».'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Une femme' }));
    expect(given.chooseGender).toHaveBeenCalledWith('female');
    await fireEvent.press(screen.getByRole('button', { name: 'Préférer ne pas dire' }));
    expect(given.chooseGender).toHaveBeenCalledWith(null);
  });

  // D129: opened from Réglages, by someone whose garden may be far along, the choice does not say
  // « Ton jardin est prêt. » (the invitation of the first day, D118, keeps it).
  it('opened from Réglages, says what an account does, in the three languages', async () => {
    const titles = {
      fr: ['Garde ton jardin.', 'Crée un compte pour le retrouver sur tous tes appareils.'],
      en: ['Keep your garden.', 'Create an account to find it on all your devices.'],
      ar: ['احفظ حديقتك.', 'أنشئ حسابًا لتجدها على كل أجهزتك.'],
    } as const;
    for (const language of ['fr', 'en', 'ar'] as const) {
      await showLanguage(language);
      await show('choice-settings');
      const [title, lead] = titles[language];
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
      expect(screen.getByText(lead)).toBeOnTheScreen();
      expect(
        screen.queryByText(/^(Ton jardin est prêt\.|Your garden is ready\.|حديقتك جاهزة\.)$/),
      ).toBeNull();
    }
  });

  it('as the invitation of the first day, keeps « Ton jardin est prêt. »', async () => {
    await showLanguage('fr');
    await show('choice');
    expect(screen.getByRole('header', { name: 'Ton jardin est prêt.' })).toBeOnTheScreen();
  });

  it('follows the text size: nothing is cut at the largest sizes', async () => {
    await setDeviceConditions({ fontScale: 3 });
    await showLanguage('fr');
    await show('choice');
    expect(screen.getByText('Ton jardin est prêt.')).toBeOnTheScreen();
  });
});

function RequestProbe() {
  const { entry } = useAccountFlowRequest();
  return null === entry ? null : <Text>{JSON.stringify(entry)}</Text>;
}

describe('the account in the settings', () => {
  function wiring(state: Awaited<ReturnType<AccountService['current']>>) {
    const service = {
      current: jest.fn(async () => state),
      signOut: jest.fn(async () => undefined),
    } as unknown as AccountService; // only the two methods the section calls
    const profiles = {
      readMine: jest.fn(async () => ({ displayName: 'Omar', pseudo: 'omar.b' })),
      checkPseudo: jest.fn(),
      suggestPseudos: jest.fn(),
      save: jest.fn(),
    };
    return { service, profiles };
  }

  it('signed out: the way into the account flow', async () => {
    await showLanguage('fr');
    await render(
      <>
        <GroupedList>
          <AccountSection wiring={wiring({ kind: 'anonymous', userId: 'x' })} confirm={jest.fn()} />
        </GroupedList>
        <RequestProbe />
      </>,
    );
    await fireEvent.press(await screen.findByText('Créer un compte ou se connecter'));
    expect(screen.getByText('{"kind":"choice"}')).toBeOnTheScreen();
  });

  it('signed in: how, the pseudo to change at any time, and signing out once confirmed', async () => {
    await showLanguage('fr');
    const given = wiring({
      kind: 'account',
      userId: 'x',
      email: 'omar@exemple.com',
      provider: 'apple',
    });
    const confirm = jest.fn((options: { onConfirm: () => void }) => options.onConfirm());
    await render(
      <>
        <GroupedList>
          <AccountSection wiring={given} confirm={confirm} />
        </GroupedList>
        <RequestProbe />
      </>,
    );
    expect(await screen.findByText('Connecté avec Apple')).toBeOnTheScreen();
    expect(screen.getByText('@omar.b')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Pseudo'));
    expect(screen.getByText('{"kind":"pseudo"}')).toBeOnTheScreen();
    closeAccountFlow();
    await fireEvent.press(await screen.findByText('Se déconnecter'));
    expect(confirm).toHaveBeenCalled();
    expect(given.service.signOut).toHaveBeenCalled();
  });
});
