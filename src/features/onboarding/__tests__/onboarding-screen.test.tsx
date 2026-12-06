import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Dimensions, StyleSheet } from 'react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import { computeGoalPlan } from '@/domain/goal-plan';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { basmalaInkMetrics, gapBelowInk, PHONETIC_GAP } from '@/ui';
import { currentStatusBarStyle } from '@/ui/status-bar-style';
import {
  iosPaletteColor,
  resetDeviceConditions,
  setDeviceConditions,
  withDescendants,
} from '@/ui/test-support/environment';

import { OnboardingScreen } from '../onboarding-screen';
import { archipelagoLayout, stageLayout } from '../stage-layout';
import { ONBOARDING_PAGES, REPLAY } from '../pages';
import { useOnboarding, type OnboardingDependencies } from '../use-onboarding';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

const TODAY = parseLocalDate('2026-11-25');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const LAST = ONBOARDING_PAGES.length - 1;

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(resetDeviceConditions);

function permissions(status: 'undetermined' | 'granted' = 'undetermined') {
  const notifications: NotificationPermissions = {
    getStatus: jest.fn(async () => status),
    request: jest.fn(async () => 'granted' as const),
  };
  return notifications;
}

function Flow(props: Omit<OnboardingDependencies, 'today'>) {
  const { model, actions } = useOnboarding({ introduction: REPLAY, ...props, today: TODAY });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

async function open(
  options: { page?: number; completed?: boolean; notifications?: NotificationPermissions } = {},
) {
  const onFinished = jest.fn();
  const notifications = options.notifications ?? permissions();
  const store = await renderWithStore(
    <Flow
      notifications={notifications}
      onFinished={onFinished}
      initialPageIndex={options.page ?? 0}
    />,
    { settings: { onboardingCompleted: options.completed ?? false } },
  );
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
  return { store, onFinished, notifications };
}

async function stepTo(page: number) {
  const dots = () =>
    screen.getByTestId('onboarding-pager-indicator', { includeHiddenElements: true });
  for (let k = 0; k < page; k += 1) {
    await fireEvent(dots(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  }
}

describe('the first launch, "voix" direction', () => {
  it('opens on the bare earth, with its words and the hint to swipe sideways, and the scene described', async () => {
    await open();
    expect(screen.getByRole('header', { name: 'Une terre nue.' })).toBeOnTheScreen();
    // The pages turn sideways (owner, 27 November 2026): no more "Glisse vers le haut".
    expect(screen.getByText('Glisse pour tourner la page')).toBeOnTheScreen();
    expect(screen.queryByText('Glisse vers le haut')).toBeNull();
    expect(screen.getByRole('image', { name: 'Jardin : terre nue' })).toBeOnTheScreen();
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 1 sur 11',
    });
    // No skip and no next button (owner's decision).
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows where one is on a line of water, not dots: one notch between two pages (D98)', async () => {
    await open({ page: 4 });
    const hidden = { includeHiddenElements: true };
    const line = screen.getByTestId('onboarding-pager-line', hidden);
    // A progress of the app's one thread: page 5 of 11, ten notches, filled to the fifth.
    expect(line).toHaveAccessibilityValue({ now: 5, max: 11 });
    expect(screen.getByTestId('onboarding-pager-line-notch-9', hidden)).toBeOnTheScreen();
    expect(
      StyleSheet.flatten(screen.getByTestId('onboarding-pager-line-water', hidden).props.style)
        .width,
    ).toBe(`${(5 / 11) * 100}%`);
    // The same line in the deep water's values, for the two pages of the voice.
    expect(screen.getByTestId('onboarding-pager-line-deep', hidden)).toBeOnTheScreen();
    // VoiceOver still turns the pages with one adjustable element.
    expect(screen.getByTestId('onboarding-pager-indicator')).toHaveAccessibilityValue({
      text: 'Page 5 sur 11',
    });
  });

  it('turns one page per step, with a light tick as each page settles', async () => {
    await open();
    await stepTo(1);
    expect(screen.getByRole('header', { name: 'Lis, et l’eau coule.' })).toBeOnTheScreen();
    // Ten pages (v3): the second one rests on hizb 20, hizb 8 is crossed on the way.
    expect(screen.getByRole('image', { name: 'Jardin au hizb 20' })).toBeOnTheScreen();
    // The tick comes once the page has been the one chosen for 150 ms (config.ts).
    await waitFor(() => expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1));
  });

  // Audit of 27 November 2026, I3: the StatusBar component had no effect on iOS.
  it('asks for light status bar text over the dusk of the voice pages', async () => {
    await open({ page: 6 });
    expect(currentStatusBarStyle('onboarding')).toBe('light');
  });

  it('leaves the status bar to the phone under the skies of the day (night skies in Dark Mode)', async () => {
    await open({ page: 1 });
    expect(currentStatusBarStyle('onboarding')).toBe('auto');
  });

  // D61: the top of the first page's sky is the end of the night, by day too.
  it('asks for light status bar text over the night and the dawn of the first page', async () => {
    await open({ page: 0 });
    expect(currentStatusBarStyle('onboarding')).toBe('light');
  });

  it('describes each feature page in words for screen readers', async () => {
    await open({ page: 5 });
    expect(
      screen.getByRole('header', { name: 'Lis à voix haute, l’appli te suit.' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: /^Lecture à voix haute/ })).toBeOnTheScreen();
    // The silent demonstration: no play button, there is no licensed recitation audio yet.
    expect(screen.queryByRole('button')).toBeNull();
    await stepTo(1);
    expect(
      screen.getByRole('image', { name: /^Passage reconnu à l’écoute : Al-Kahf/ }),
    ).toBeOnTheScreen();
    await stepTo(1);
    expect(
      screen.getByRole('image', { name: /^Ton jardin et celui de Mostapha, côte à côte/ }),
    ).toBeOnTheScreen();
    await stepTo(1);
    expect(screen.getByRole('image', { name: /^Un jardin au nom d’un défunt/ })).toBeOnTheScreen();
  });

  it('shows what the goal means, live, from the goal-plan domain', async () => {
    await open({ page: LAST });
    const threeMonths = computeGoalPlan({ kind: '3-months' }, TODAY);
    expect(screen.getByRole('button', { name: '3 mois', selected: true })).toBeOnTheScreen();
    // The figure and its unit are two texts a gap apart. A space typed after the figure sat on
    // its outer side in Arabic, where a lone figure is still written left to right: the iPhone
    // showed "7صفحة" (iOS photo of 27 November 2026).
    const figure = screen.getByText(String(threeMonths.pagesPerDay));
    expect(figure).toBeOnTheScreen();
    expect(figure.parent).toHaveStyle({ flexDirection: 'row', columnGap: 4 });
    expect(
      screen.getByText(`Dans un mois : ${threeMonths.hizbAfter30Days} hizb`, {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '1 mois' }));
    const oneMonth = computeGoalPlan({ kind: '1-month' }, TODAY);
    expect(screen.getByRole('button', { name: '1 mois', selected: true })).toBeOnTheScreen();
    expect(screen.getByText(String(oneMonth.pagesPerDay))).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'À mon rythme' }));
    expect(screen.getByText('Quand tu veux')).toBeOnTheScreen();
  });

  // Audit defect 1 (D105): « À mon rythme » was cut to « À mon ryth… » in four equal segments.
  it('draws the duration as segments as wide as their words at the usual text size', async () => {
    setDeviceConditions({ fontScale: 1 });
    await open({ page: LAST });
    const own = screen.getByRole('radio', { name: 'À mon rythme' });
    expect(StyleSheet.flatten(own.props.style).flexBasis).toBe('auto');
    expect(screen.getByRole('radio', { name: '3 mois' })).toBeChecked();
    await fireEvent.press(own);
    expect(screen.getByText('Quand tu veux')).toBeOnTheScreen();
  });

  it('saves the goal and the moment on "Créer mon jardin", the other reminders on, then asks the system', async () => {
    const { store, onFinished, notifications } = await open({ page: LAST });
    // One page holds the goal, its reminder and the button (v3); the switches are in Réglages.
    await fireEvent.press(screen.getByRole('button', { name: '1 an' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Après Fajr' }));
    expect(screen.queryByTestId('onboarding-friday')).toBeNull();
    expect(screen.queryByTestId('onboarding-thirsty')).toBeNull();
    expect(store.getState().settings.onboardingCompleted).toBe(false);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    const { settings } = store.getState();
    expect(settings.goalKind).toBe('1-year');
    expect(settings.dailyGoalPages).toBe(computeGoalPlan({ kind: '1-year' }, TODAY).pagesPerDay);
    expect(settings.reminders).toMatchObject({
      dailyEnabled: true,
      dailyTime: { hour: 7, minute: 0 },
      fridayKahfEnabled: true,
      thirstyGardenEnabled: true,
    });
    expect(settings.onboardingCompleted).toBe(true);
    // The system's alert comes right after « Créer mon jardin », with no screen before it (D113).
    expect(notifications.request).toHaveBeenCalledTimes(1);
    // A medium impact on the press (motion spec §13).
    expect(Haptics.impactAsync).toHaveBeenCalledWith('medium');
    expect(onFinished).toHaveBeenCalledWith({ isReplay: false, from: null });
  });

  // Audit A to Z, defect 2 (D110): the chosen moment is green with a check, not ringed in black.
  it('marks the chosen moment with the green of a choice and a check, the others with their symbol', async () => {
    await open({ page: LAST });
    await fireEvent.press(screen.getByRole('button', { name: 'Le soir' }));
    const hidden = { includeHiddenElements: true };
    const symbols = (testID: string) =>
      withDescendants(screen.getByTestId(testID))
        .map((element) => element.props.symbol?.ios ?? element.props.name)
        .filter((name): name is string => typeof name === 'string');
    expect(symbols('onboarding-moment-evening')).toContain('checkmark');
    expect(symbols('onboarding-moment-midday')).toContain('sun.max');
    expect(symbols('onboarding-moment-midday')).not.toContain('checkmark');
    const fills = (testID: string) =>
      withDescendants(screen.getByTestId(testID, hidden)).map(
        (element) => StyleSheet.flatten(element.props.style)?.backgroundColor,
      );
    expect(fills('onboarding-moment-evening')).toContainEqual(iosPaletteColor('actionTonal'));
    expect(fills('onboarding-moment-midday')).not.toContainEqual(iosPaletteColor('actionTonal'));
  });

  it('asks nothing of the system when the permission was already given, or when opened again', async () => {
    const granted = permissions('granted');
    await open({ page: LAST, notifications: granted });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Créer mon jardin' }));
    });
    expect(granted.request).not.toHaveBeenCalled();
  });

  it('ends with "Terminé" and no question when opened again from the settings', async () => {
    const { notifications, onFinished } = await open({ page: LAST, completed: true });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Terminé' }));
    });
    expect(notifications.getStatus).not.toHaveBeenCalled();
    expect(onFinished).toHaveBeenCalledWith({ isReplay: true, from: null });
  });

  it('slides the next page in from the right, by the whole width (MOTION-SPEC.md §4)', async () => {
    await open({ page: 0 });
    const next = screen.getByTestId('onboarding-copy-growing', { includeHiddenElements: true });
    expect(next.parent).toHaveStyle({ transform: [{ translateX: WINDOW.width }] });
    const shown = screen.getByTestId('onboarding-copy-bareEarth');
    expect(shown.parent).toHaveStyle({ transform: [{ translateX: 0 }] });
  });

  it('mirrors the pages in right to left: the next page waits on the left', async () => {
    setDeviceConditions({ rightToLeft: true });
    await open({ page: 0 });
    const next = screen.getByTestId('onboarding-copy-growing', { includeHiddenElements: true });
    expect(next.parent).toHaveStyle({ transform: [{ translateX: -WINDOW.width }] });
  });

  it('with "reduce motion", moves nothing: the words only fade, the garden does not turn', async () => {
    setDeviceConditions({ reducedMotion: true });
    await open({ page: 0 });
    // Let the device setting arrive.
    await act(async () => {});
    const copy = screen.getByRole('header', { name: 'Une terre nue.' }).parent;
    expect(copy).toHaveStyle({ transform: [{ translateY: 0 }] });
    // Straight and still: no 3D transform at all, no arrival.
    expect(screen.getByTestId('onboarding-garden', { includeHiddenElements: true })).toHaveStyle({
      transform: [{ translateY: 0 }, { scale: 1 }],
    });
  });

  it('turns the garden a few degrees per page without reduce motion', async () => {
    // The second page (the first page arrives by its own moment, the first drop: D61).
    await open({ page: 1 });
    // At the first frame (the frame clock does not run here) the garden is at the start of its
    // arrival: 14 points low, at 97 % (motion spec §2), and already turned −1°; in place sideways
    // (its drift as the pages pass is nothing on a page at rest).
    expect(screen.getByTestId('onboarding-garden', { includeHiddenElements: true })).toHaveStyle({
      transform: [
        { translateX: 0 },
        { translateY: 14 },
        { scale: 0.97 },
        { perspective: 1400 },
        { rotateY: '-1deg' },
      ],
    });
  });

  it('steps the camera back on page 3 for the gardens to come, behind the garden’s plane (D81)', async () => {
    await open({ page: 2 });
    const back = archipelagoLayout(stageLayout({ ...WINDOW, top: 0, bottom: 0 }), false).main;
    expect(back.scale).toBeLessThan(0.9);
    expect(back.dy).toBeGreaterThan(0);
    expect(screen.getByTestId('onboarding-garden', { includeHiddenElements: true })).toHaveStyle({
      transform: [
        { translateX: back.dx },
        { translateY: 14 + back.dy },
        { scale: 0.97 * (1 + (back.scale - 1) * 1) },
        { perspective: 1400 },
        { rotateY: '5deg' },
      ],
    });
    // The six gardens to come, mounted a few a frame (D69), never inside the garden's plane.
    const gardens = screen.getByTestId('onboarding-gardens-to-come', {
      includeHiddenElements: true,
    });
    const plane = screen.getByTestId('onboarding-garden-plane', { includeHiddenElements: true });
    expect(plane.children).toHaveLength(1);
    expect(gardens.parent).not.toBe(plane);
    expect(screen.getByText('Jardin 1 sur 7', { includeHiddenElements: true })).toBeTruthy();
  });

  it('turns the garden alone in a plane of its own (iOS photos of 27 November 2026)', async () => {
    // On the iPhone, pages 1 to 9 showed half a garden and half the app's name ("atuk", "Jann"):
    // a view turned in 3D among its siblings goes behind them on one side and in front of them
    // on the other. Alone in a parent that is really drawn, it is flattened into that parent.
    await open({ page: 0 });
    const garden = screen.getByTestId('onboarding-garden', { includeHiddenElements: true });
    const plane = screen.getByTestId('onboarding-garden-plane', { includeHiddenElements: true });
    expect(garden.parent).toBe(plane);
    expect(plane.children).toHaveLength(1);
    expect(plane).toHaveProp('collapsable', false);
    expect(plane).toHaveProp('pointerEvents', 'none');
    expect(plane).toHaveStyle({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 });
  });

  // The same rule for every view of the first launch, on pages turned both ways (-5°, +1°, +4°):
  // the CI screen check of 6f46ea0 showed the stage's views (garden, name, caption, verse, dots)
  // losing the side the garden turns away from on every turned page, whole on the straight ones.
  // Any view turned in 3D must be alone in a flat native view; none may sit among the others.
  // Pages 2 and 3 rest on the story's -1° and +5°; the drought (page 4, D81) rests straight on
  // the dead earth. The first page opens straight, on its first drop (first-drop-screen.test.tsx).
  it.each([1, 2])('turns nothing in 3D among other views (page %i)', async (page) => {
    await open({ page });
    const turned = hostNodes(screen.getByTestId('onboarding')).filter(isTurnedIn3D);
    expect(turned.map((node) => node.props.testID)).toContain('onboarding-garden');
    for (const node of turned) {
      const { parent } = node;
      expect(parent?.props.collapsable).toBe(false);
      expect(parent === null ? [] : hostChildren(parent)).toEqual([node]);
      expect(parent === null ? false : isTurnedIn3D(parent)).toBe(false);
    }
  });
});

type Node = ReturnType<typeof screen.getByTestId>;

/** Every element under `root` (the test renderer holds host elements only: native views). */
function hostNodes(root: Node): Node[] {
  const found: Node[] = [];
  const visit = (node: Node) => {
    found.push(node);
    hostChildren(node).forEach(visit);
  };
  visit(root);
  return found;
}

function hostChildren(node: Node): Node[] {
  return node.children.filter((child): child is Node => typeof child !== 'string');
}

/** A transform with depth: a perspective or a turn around a horizontal or vertical axis. */
function isTurnedIn3D(node: Node): boolean {
  const flat = [node.props.style].flat(Infinity) as ({ transform?: object[] } | null | false)[];
  return flat.some(
    (style) =>
      style !== null &&
      style !== false &&
      style !== undefined &&
      (style.transform ?? []).some(
        (step) => 'perspective' in step || 'rotateX' in step || 'rotateY' in step,
      ),
  );
}

describe('« Tu lis l’arabe ? », before the last page (D58)', () => {
  const QUESTION = ONBOARDING_PAGES.findIndex((page) => page.kind === 'phonetics');

  it('is the tenth of eleven pages, the question, its three answers and where to change it', async () => {
    expect(QUESTION).toBe(9);
    await open({ page: QUESTION });
    expect(screen.getByRole('header', { name: 'Tu lis l’arabe ?' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /^Oui, Le texte arabe, seul/ })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /^Un peu/ })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /^Pas encore/ })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Tu pourras changer à tout moment : menu Affichage, en haut du lecteur, ou Réglages.',
      ),
    ).toBeOnTheScreen();
  });

  it('sets the phonetics of the preview under the lowest ink of the basmala, with a gap', async () => {
    await open({ page: QUESTION });
    const arabic = StyleSheet.flatten(screen.getByTestId('onboarding-preview-arabic').props.style);
    const latin = StyleSheet.flatten(screen.getByTestId('onboarding-preview-latin').props.style);
    const { fontScale } = Dimensions.get('window');
    expect(latin.marginTop).toBe(
      gapBelowInk(basmalaInkMetrics, arabic.fontSize, arabic.lineHeight, fontScale),
    );
    expect(latin.marginTop).toBeGreaterThanOrEqual(PHONETIC_GAP);
  });

  it('chooses nothing before the person answers: the reader keeps the Arabic alone', async () => {
    const { store } = await open({ page: QUESTION });
    for (const answer of ['yes', 'a-little', 'not-yet']) {
      expect(screen.getByTestId(`onboarding-reads-arabic-${answer}`)).not.toBeChecked();
    }
    expect(store.getState().settings).toMatchObject({
      phoneticDisplay: 'arabic',
      phoneticWordTap: false,
    });
  });

  it('"Pas encore": the phonetics under each verse, at once', async () => {
    const { store } = await open({ page: QUESTION });
    await fireEvent.press(screen.getByTestId('onboarding-reads-arabic-not-yet'));
    expect(store.getState().settings).toMatchObject({
      phoneticDisplay: 'arabic-phonetic',
      phoneticWordTap: true,
    });
    expect(screen.getByTestId('onboarding-reads-arabic-not-yet')).toBeChecked();
  });

  it('"Un peu": the Arabic, a tap on a word for its phonetics; "Oui": the Arabic alone', async () => {
    const { store } = await open({ page: QUESTION });
    await fireEvent.press(screen.getByTestId('onboarding-reads-arabic-a-little'));
    expect(store.getState().settings).toMatchObject({
      phoneticDisplay: 'arabic',
      phoneticWordTap: true,
    });
    await fireEvent.press(screen.getByTestId('onboarding-reads-arabic-yes'));
    expect(store.getState().settings).toMatchObject({
      phoneticDisplay: 'arabic',
      phoneticWordTap: false,
    });
  });

  it('shows the answer the settings stand for when the introduction is opened again', async () => {
    const { store } = await open({ page: QUESTION, completed: true });
    expect(screen.getByTestId('onboarding-reads-arabic-yes')).toBeChecked();
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
  });
});
