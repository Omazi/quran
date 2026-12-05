/**
 * The first day, end to end on the home screen (D115, « les parcours qui se croisent »): what a new
 * person sees, in order, and that nothing walks over anything else. The threshold, the reader's
 * question and the invitation to create an account have their own tests; this one pins the order
 * on the home screen, where most of them meet:
 *
 * 1. after the threshold: « Une terre nue », « Premier jour » unlit, the ring on the basin, no tip;
 * 2. back from the first page: VoiceOver hears « La première eau » once; the top, the pill and the
 *    words of the scene still say the bare earth until the drop lands;
 * 3. the drop lands: one sound of water and one light touch (no second sound for the page), the
 *    pill lights, the scene says the water and its pages;
 * 4. the camera is back: « La première eau de ton jardin », then the first goal when the page
 *    reached it, one after the other;
 * 5. then only, the tip « Appuie longuement… », alone.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { parseLocalDate } from '@/domain/shared/local-date';
import { skyStateAt, type LivingGarden } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import type { KeyValueStorage } from '@/store';
import { colorValuesFor } from '@/ui';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { CONTEMPLATE_TIP, DROP_HOME_MOTION } from '../config';
import { playFeedback } from '../feedback-events';
import { FIRST_MOMENTS } from '../first-moments';
import { buildHomeModel, type HomeActions, type HomeReadyModel } from '../home-model';
import { LivingHome } from '../living-home';
import { chromeOf } from '../use-sky-chrome';

jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));

// The garden the screen talks to: what it was last told, and how VoiceOver names it.
let living: LivingGarden | undefined;
let sceneLabel: string | undefined;
jest.mock('@/features/garden', () => {
  const actual = jest.requireActual<typeof import('@/features/garden')>('@/features/garden');
  return {
    ...actual,
    GardenView3D: (props: { living?: LivingGarden; label?: string }) => {
      living = props.living;
      sceneLabel = props.label;
      return null;
    },
  };
});

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

/** The first `pages` pages, all read today, with a goal of `goal` pages. */
function firstDay(pages: number, goal: number): HomeReadyModel {
  let journal = EMPTY_JOURNAL;
  for (let page = 1; page <= pages; page += 1) {
    journal = recordPageRead(journal, { page, date: TODAY });
  }
  return buildHomeModel({
    journal,
    settings: { dailyGoalPages: goal, userSeed: 2026, lastOpenedPage: null, pauses: [] },
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

function memory(): KeyValueStorage & { text: () => string | null } {
  let kept: string | null = null;
  return {
    getItem: async () => kept,
    setItem: async (_key, value) => {
      kept = value;
    },
    removeItem: async () => {
      kept = null;
    },
    text: () => kept,
  };
}

const ACTIONS = {
  readAndWater: jest.fn(),
  retry: jest.fn(),
  openProfile: jest.fn(),
  openFriends: jest.fn(),
  openFriend: jest.fn(),
  startNewKhatma: jest.fn(),
  share: jest.fn(),
  dismissArrival: jest.fn(),
  recognize: jest.fn(),
} as unknown as HomeActions;

const announce = () => jest.mocked(AccessibilityInfo.announceForAccessibility);
const word = () => screen.queryByTestId('home-drop-word', { includeHiddenElements: true });
const tip = () => screen.queryByTestId('home-contemplate-tip', { includeHiddenElements: true });
/** The colour of the sign of water (`water.waves`) in the « Premier jour » pill. */
function pillSign(): unknown {
  type Node = { props: Record<string, unknown>; children: readonly (Node | string)[] };
  const find = (node: Node): Node | null => {
    if (node.props.name === 'water.waves') return node;
    for (const child of node.children) {
      if (typeof child === 'string') continue;
      const found = find(child);
      if (found !== null) return found;
    }
    return null;
  };
  return find(screen.getByTestId('home-streak') as unknown as Node)?.props.tintColor;
}

beforeEach(async () => {
  jest.useFakeTimers();
  living = undefined;
  sceneLabel = undefined;
  jest.mocked(playFeedback).mockClear();
  announce().mockClear();
  await showLanguage('fr');
});
afterEach(async () => {
  jest.useRealTimers();
  await resetDeviceConditions();
});

it('walks the first day in order, one thing at a time', async () => {
  const moments = memory();
  const tips = memory();
  const at = (model: HomeReadyModel, isFocused: boolean) => (
    <LivingHome
      model={model}
      actions={ACTIONS}
      today={TODAY}
      neighbours={{ status: 'signed-out' }}
      isFocused={isFocused}
      chrome={chromeOf(skyStateAt(12), 'light')}
      sunNotice={null}
      firstMomentsStorage={moments}
      contemplateTipStorage={tips}
    />
  );
  const water = colorValuesFor('light').water;

  // 1. The threshold has opened on the new garden.
  const before = firstDay(0, 1);
  const view = await render(at(before, true));
  await fireEvent(screen.getByTestId('home-top', { includeHiddenElements: true }), 'layout', {
    nativeEvent: { layout: { x: 0, y: 59, width: 393, height: 96 } },
  });
  await act(async () => undefined);
  expect(screen.getByTestId('home-title')).toHaveTextContent('Une terre nue');
  expect(screen.getByTestId('home-streak-text')).toHaveTextContent('Premier jour');
  expect(pillSign()).not.toBe(water);
  expect(living?.growthRingPlace).toBe('centre');
  expect(sceneLabel).toBe('Terre nue, aucun hizb terminé');
  await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs * 3));
  expect(tip()).toBeNull();
  expect(announce()).not.toHaveBeenCalled();
  expect(playFeedback).not.toHaveBeenCalled();

  // 2. The reader opens over it; the first page counts there (and reaches the goal of one page).
  await view.rerender(at(before, false));
  const after = firstDay(1, 1);
  await view.rerender(at(after, false));
  await view.rerender(at(after, true));
  // Back: VoiceOver hears the first water once, with where the reading stands.
  expect(announce()).toHaveBeenCalledTimes(1);
  expect(announce()).toHaveBeenLastCalledWith(
    expect.stringMatching(/^La première eau de ton jardin, Hizb 1\s: 1 page sur 11$/u),
  );
  // Until the drop lands, the screen still shows the bare earth: the top, the pill, the scene.
  expect(screen.getByTestId('home-title')).toHaveTextContent('Une terre nue');
  expect(pillSign()).not.toBe(water);
  expect(sceneLabel).toBe('Terre nue, aucun hizb terminé');

  // 3. The camera leaves for the basin and the drop lands.
  const garden = living;
  if (garden === undefined) throw new Error('no garden');
  await act(async () => garden.onGlideChange?.(true));
  await act(async () => {
    garden.beforeGrow?.({ x: 196, y: 426 }, () => garden.onGrow?.('first-water'));
  });
  await act(async () => jest.advanceTimersByTime(2000));
  expect(jest.mocked(playFeedback).mock.calls.map(([event]) => event)).toEqual(['drop', 'splash']);
  // As the line of the day turns to gold.
  await act(async () => jest.advanceTimersByTime(FIRST_MOMENTS.goalAfterDropMs));
  // One sound as the drop falls, one sound of water and one light touch where it lands: no sound
  // of a page on top of the water's; the goal's success comes after, in the hand alone.
  expect(jest.mocked(playFeedback).mock.calls.map(([event]) => event)).toEqual([
    'drop',
    'splash',
    'goal',
  ]);
  expect(screen.getByTestId('home-title')).toHaveTextContent('L’eau avance');
  expect(pillSign()).toBe(water);
  expect(sceneLabel).toBe('Jeune jardin, l’eau avance, 1 page sur 11 du hizb 1');
  // Nothing on glass while the camera is away.
  expect(word()).toBeNull();
  expect(tip()).toBeNull();

  // 4. The camera is back: the first water's word, then the first goal's.
  await act(async () => living?.onGlideChange?.(false));
  expect(word()).toHaveTextContent('La première eau de ton jardin');
  expect(tip()).toBeNull();
  await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.wordShowMs + 50));
  expect(word()).toHaveTextContent('Rien de plus n’est demandé aujourd’hui');
  expect(tip()).toBeNull();
  // Said once each: the water on the way back, the goal with its word.
  expect(announce().mock.calls.map(([text]) => text)).toEqual([
    expect.stringMatching(/^La première eau de ton jardin/),
    'Rien de plus n’est demandé aujourd’hui',
  ]);
  await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.wordShowMs + 50));
  expect(word()).toBeNull();
  expect(moments.text()).toBe('{"water":true,"goal":true}');

  // 5. Only then, alone, the tip.
  await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs));
  expect(tip()).not.toBeNull();
  expect(word()).toBeNull();
});
