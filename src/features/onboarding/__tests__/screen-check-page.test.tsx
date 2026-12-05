import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithStore } from '@/features/settings/test-support/render-with-store';

/** The route loads the whole introduction the first time: more than Jest's five seconds. */
jest.setTimeout(20_000);

const WINDOW = { x: 0, y: 0, width: 390, height: 844 };

// The iOS check's build: `?page=N` and `?revived=1` are honoured (the flag is on), as
// `-screenCheckPage N` and `-screenCheckSeed revived` make them.
jest.mock('@/features/screen-check', () => {
  const { parseCheckPage, parseCheckRevived } = jest.requireActual<
    typeof import('@/features/screen-check/parse')
  >('@/features/screen-check/parse');
  return {
    screenCheckPage: (raw: unknown, count: number) => parseCheckPage(raw, true, count),
    screenCheckRevived: (raw: unknown) => parseCheckRevived(raw, true),
    screenCheckPagerDriver: null,
  };
});

// `mock` prefix: the only outside variable a module factory may read.
const mockParams: { page: string; revived?: string } = { page: '7' };
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), canGoBack: () => false }),
}));

async function openRoute(completed = false) {
  const Route =
    jest.requireActual<typeof import('@/app/onboarding/index')>('@/app/onboarding/index').default;
  await renderWithStore(<Route />, { settings: { onboardingCompleted: completed } });
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
}

beforeEach(() => {
  delete mockParams.revived;
});

describe('the screen check opens the page it asks for (`?page=N`, 1-based)', () => {
  it('opens page 3 of the four, the drought, its garden waiting for a touch (D113)', async () => {
    mockParams.page = '3';
    await openRoute();
    expect(
      screen.getByRole('header', { name: 'Si tu arrêtes de lire, il se dessèche.' }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 3 sur 4',
    });
    expect(
      screen.getByRole('button', { name: 'Jardin après 14 jours sans lecture' }),
    ).toBeOnTheScreen();
  });

  it('opens page 3 with the water back, as after the touch (`?revived=1`, D113)', async () => {
    mockParams.page = '3';
    mockParams.revived = '1';
    await openRoute();
    expect(
      screen.getByRole('header', { name: 'Une page suffit pour le faire revivre.' }),
    ).toBeOnTheScreen();
  });

  it('opens the last of the four pages, the goal and its reminder, with "Créer mon jardin"', async () => {
    mockParams.page = '4';
    await openRoute();
    expect(screen.getByRole('header', { name: 'Ton objectif du jour.' })).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Me le rappeler' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Créer mon jardin' })).toBeOnTheScreen();
  });

  it('opens page 9 of the eleven, « Lire pour un défunt », once the introduction is done (D81)', async () => {
    mockParams.page = '9';
    await openRoute(true);
    expect(screen.getByRole('header', { name: 'Lire pour un défunt.' })).toBeOnTheScreen();
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 9 sur 11',
    });
    expect(
      screen.getByTestId('onboarding-memorial-parts', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('opens the first page for a page that does not exist', async () => {
    mockParams.page = '5';
    await openRoute();
    expect(screen.getByRole('header', { name: 'Une terre nue.' })).toBeOnTheScreen();
  });
});
