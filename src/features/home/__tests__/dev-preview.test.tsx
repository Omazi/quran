import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeRoute from '@/app/(tabs)/index';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider, type AppStore } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { renderOnIOS, resetDeviceConditions } from '@/ui/test-support/environment';

import { getDevPreviewChoice, setDevPreviewChoice } from '../dev-preview/dev-preview';

/** The home after the first day (D150): before it, the home tells the first day instead. */
const AFTER_FIRST_DAY = { onboardingCompleted: true } as const;

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));

afterEach(async () => {
  setDevPreviewChoice('store');
  await resetDeviceConditions();
});

async function renderHome(store: AppStore) {
  await showLanguage('fr');
  await render(
    <AppStoreProvider store={store}>
      <HomeRoute />
    </AppStoreProvider>,
  );
}

/** The preview opens on a long-press on the date: nothing of it is on the screen before. */
async function openPreview() {
  await fireEvent(screen.getByTestId('home-date'), 'longPress');
}

describe('the developer preview of the home screen (development only)', () => {
  it('is hidden until a long-press on the date, and never sits over the garden', async () => {
    expect(__DEV__).toBe(true);
    await renderHome(createTestAppStore({ settings: AFTER_FIRST_DAY }));
    expect(screen.queryByTestId('home-dev-preview-section')).toBeNull();
    expect(screen.queryByText('Aperçu des états')).toBeNull();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    await openPreview();
    expect(screen.getByTestId('home-dev-preview-section')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('home-dev-preview-close'));
    expect(screen.queryByTestId('home-dev-preview-section')).toBeNull();
  });

  it('opens as a sheet and starts on the real data', async () => {
    await renderHome(createTestAppStore({ settings: AFTER_FIRST_DAY }));
    await openPreview();
    expect(screen.getByRole('header', { name: 'Aperçu des états' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Mes vraies données' })).toBeChecked();
    // A new person: the real data is a bare earth.
    expect(screen.getByRole('image', { name: /^Terre nue/ })).toBeOnTheScreen();
    // Seventeen choices: the real data and every state of the garden, the first pages of hizb 1,
    // the five of the young garden (« L'eau d'abord », D111, D115) and the two of the first tree
    // (D116).
    expect(screen.getAllByRole('radio')).toHaveLength(17);
  });

  const previews: readonly (readonly [string, RegExp])[] = [
    ['Florissant (hizb 24)', /^Jardin, 24 hizb sur 60, l’eau coule$/],
    ['Assoiffé (3 jours)', /^Jardin assoiffé, 24 hizb sur 60/],
    ['Fané (6 jours)', /^Jardin fané, 24 hizb sur 60/],
    ['Mourant (10 jours)', /^Jardin mourant, 24 hizb sur 60/],
    ['Terre morte (14 jours)', /^Terre morte, 24 hizb sur 60 acquis/],
    ['Ranimé (une page après 14 jours)', /^Jardin ranimé, 24 hizb sur 60, l’eau coule$/],
    ['Khatma terminée', /^Jardin complet, 60 hizb sur 60/],
    ['Terre nue', /^Terre nue, aucun hizb terminé$/],
    ['Première page (le bassin)', /^Jeune jardin, l’eau avance, 1 page sur 11 du hizb 1$/],
    ['Six pages (l’eau avance)', /^Jeune jardin, l’eau avance, 6 pages sur 11 du hizb 1$/],
    ['Hizb 1 terminé', /^Jardin, 1 hizb sur 60, l’eau coule$/],
    ['Jeune jardin laissé 4 jours', /^Jeune jardin, 1 hizb sur 60, l’eau est à sec$/],
    ['Jeune jardin laissé 14 jours', /^Jeune jardin, 1 hizb sur 60, l’eau est à sec$/],
    // The first tree (D116): growing, the garden still counts its water alone; standing, two.
    ['Le premier arbre pousse (hizb 2)', /^Jardin, 1 hizb sur 60, l’eau coule$/],
    ['Le premier arbre (hizb 2 terminé)', /^Jardin, 2 hizb sur 60, l’eau coule$/],
  ];

  it.each(previews)('shows "%s" without touching the stored data', async (choice, sceneLabel) => {
    const store = createTestAppStore({ settings: AFTER_FIRST_DAY });
    const before = store.getState();
    const changed = jest.fn();
    store.subscribe(changed);
    await renderHome(store);
    await openPreview();

    await fireEvent.press(screen.getByRole('radio', { name: choice }));
    expect(screen.getByRole('radio', { name: choice })).toBeChecked();
    expect(screen.getByRole('image', { name: sceneLabel })).toBeOnTheScreen();

    // The store was neither written nor replaced: same journal, same settings, no change told.
    expect(changed).not.toHaveBeenCalled();
    expect(store.getState().journal).toBe(before.journal);
    expect(store.getState().settings).toBe(before.settings);
    expect(store.getState().journal).toHaveLength(0);
  });

  it('comes back to the real data when asked', async () => {
    await renderHome(createTestAppStore({ settings: AFTER_FIRST_DAY }));
    await openPreview();
    await fireEvent.press(screen.getByRole('radio', { name: 'Assoiffé (3 jours)' }));
    expect(getDevPreviewChoice()).toBe('thirsty');
    await fireEvent.press(screen.getByRole('radio', { name: 'Mes vraies données' }));
    expect(getDevPreviewChoice()).toBe('store');
    expect(screen.getByRole('image', { name: /^Terre nue/ })).toBeOnTheScreen();
  });

  it('renders on an iPhone', async () => {
    await showLanguage('fr');
    await renderOnIOS(
      <AppStoreProvider store={createTestAppStore({ settings: AFTER_FIRST_DAY })}>
        <HomeRoute />
      </AppStoreProvider>,
    );
  });
});
