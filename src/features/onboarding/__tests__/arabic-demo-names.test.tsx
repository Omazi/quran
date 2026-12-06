/**
 * D122, point 10: in Arabic, the introduction wrote Latin letters where the app has Arabic names.
 * The pill « أستمع » of the voice page said « Al-Fatiha، الآية 2 », and the parts of the shared
 * khatma (page 9) bore Latin initials (K, S, M…) while page 8 writes its names in Arabic.
 */
import { fireEvent, screen } from '@testing-library/react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { OnboardingScreen } from '../onboarding-screen';
import { REPLAY, ONBOARDING_PAGES } from '../pages';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

const TODAY = parseLocalDate('2026-12-06');
const WINDOW = { x: 0, y: 0, width: 393, height: 852 };
const LATIN = /[A-Za-z]/;

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(async () => {
  await resetDeviceConditions();
  await showLanguage('fr');
});

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ introduction: REPLAY, ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

async function openIn(language: 'fr' | 'ar', kind: string) {
  await showLanguage(language);
  if (language === 'ar') setDeviceConditions({ rightToLeft: true });
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => 'undetermined' as const),
    request: jest.fn(async () => 'granted' as const),
  };
  await renderWithStore(
    <Flow
      notifications={notifications}
      onFinished={jest.fn()}
      initialPageIndex={ONBOARDING_PAGES.findIndex((page) => page.kind === kind)}
    />,
    { settings: { onboardingCompleted: true }, language },
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
}

/** Every text drawn under an element, hidden from VoiceOver or not. */
function textsUnder(testID: string): string[] {
  const root = screen.getByTestId(testID, { includeHiddenElements: true });
  const texts: string[] = [];
  const visit = (node: typeof root) => {
    for (const child of node.children) {
      if (typeof child === 'string') texts.push(child);
      else visit(child);
    }
  };
  visit(root);
  return texts;
}

describe('the introduction writes the app’s Arabic names in Arabic (D122)', () => {
  it('names Al-Fatiha in Arabic under « أستمع »', async () => {
    await openIn('ar', 'voice');
    expect(
      screen.getAllByText('الفاتحة، الآية 1', { includeHiddenElements: true })[0],
    ).toBeTruthy();
    expect(screen.queryAllByText(/Al-F/, { includeHiddenElements: true })).toHaveLength(0);
  });

  it('keeps « Al-Fātiḥa » in French', async () => {
    await openIn('fr', 'voice');
    expect(
      screen.queryAllByText(/^Al-F.*, verset 1$/, { includeHiddenElements: true }).length,
    ).toBe(1);
  });

  it('names Al-Kahf in Arabic on the card of the passage found (simulator, 6 December 2026)', async () => {
    await openIn('ar', 'recognition');
    const card = textsUnder('onboarding-found-card');
    expect(card).toContain('الكهف، الآية 10');
    for (const text of card) expect(text).not.toMatch(/Al-K/);
    expect(screen.queryAllByText(/Al-K/, { includeHiddenElements: true })).toHaveLength(0);
  });

  it('keeps « Al-Kahf » on that card in French', async () => {
    await openIn('fr', 'recognition');
    expect(textsUnder('onboarding-found-card')).toContain('Al-Kahf, verset 10');
  });

  it('marks the parts taken by relatives with Arabic initials, from the names of page 8', async () => {
    await openIn('ar', 'memorial');
    const initials = textsUnder('onboarding-memorial-parts').filter((text) => /^\D$/.test(text));
    expect(initials.length).toBe(11);
    for (const initial of initials) expect(initial).not.toMatch(LATIN);
    expect(new Set(initials)).toEqual(new Set(['م', 'ت', 'س']));
  });

  it('keeps the initials of the mockup in French', async () => {
    await openIn('fr', 'memorial');
    const initials = textsUnder('onboarding-memorial-parts').filter((text) => /^\D$/.test(text));
    expect(initials.join('')).toBe('KSMTYKOTHMZ');
  });
});
