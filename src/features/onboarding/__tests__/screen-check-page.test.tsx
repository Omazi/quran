import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithStore } from '@/features/settings/test-support/render-with-store';

/** The route loads the whole introduction the first time: more than Jest's five seconds. */
jest.setTimeout(20_000);

const WINDOW = { x: 0, y: 0, width: 390, height: 844 };

// The iOS check's build: `?page=N` is honoured (the flag is on), as `-screenCheckPage N` makes it.
jest.mock('@/features/screen-check', () => {
  const { parseCheckPage } = jest.requireActual<typeof import('@/features/screen-check/parse')>(
    '@/features/screen-check/parse',
  );
  return {
    screenCheckPage: (raw: unknown, count: number) => parseCheckPage(raw, true, count),
    screenCheckPagerDriver: null,
  };
});

// `mock` prefix: the only outside variable a module factory may read.
const mockParams = { page: '7' };
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), canGoBack: () => false }),
}));

async function openRoute() {
  const Route =
    jest.requireActual<typeof import('@/app/onboarding/index')>('@/app/onboarding/index').default;
  await renderWithStore(<Route />);
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
}

describe('the screen check opens the page it asks for (`?page=N`, 1-based)', () => {
  it('opens page 4, the drought in one page (eleven pages, D81)', async () => {
    mockParams.page = '4';
    await openRoute();
    expect(
      screen.getByRole('header', { name: 'Si tu arrêtes de lire, il se dessèche.' }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 4 sur 11',
    });
  });

  it('opens the last page, the goal and its reminder, with "Créer mon jardin"', async () => {
    mockParams.page = '11';
    await openRoute();
    expect(screen.getByRole('header', { name: 'Ton objectif du jour.' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Créer mon jardin' })).toBeOnTheScreen();
  });

  it('opens page 9, « Lire pour un défunt » (D81)', async () => {
    mockParams.page = '9';
    await openRoute();
    expect(screen.getByRole('header', { name: 'Lire pour un défunt.' })).toBeOnTheScreen();
    expect(
      screen.getByTestId('onboarding-memorial-parts', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('opens the first page for a page that does not exist', async () => {
    mockParams.page = '12';
    await openRoute();
    expect(screen.getByRole('header', { name: 'Une terre nue.' })).toBeOnTheScreen();
  });
});
