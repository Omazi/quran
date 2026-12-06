/**
 * The moments of « L'eau d'abord » on the home screen (D111): « La première eau » after the very
 * first page, once; the first goal reached; what the garden is told (its frame, its plan, its
 * ring, its water); what VoiceOver hears; with and without motion. The 3D garden is a stand-in
 * that keeps what the screen tells it: its own behaviour is tested with the surface.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { addDays, parseLocalDate } from '@/domain/shared/local-date';
import {
  FIRST_WATER,
  LEVEL_1_ART,
  skyStateAt,
  type GardenArt,
  type LivingGarden,
} from '@/features/garden';
import { closeAccountFlow, openAccountFlow } from '@/features/account';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { closeHandles, getHandle, openHandles } from '@/features/screen-check/handles';
import type { KeyValueStorage } from '@/store';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { CONTEMPLATE_TIP, DROP_HOME_MOTION } from '../config';
import { READING_HISTORY_CONFIG } from '../dev-preview/reading-histories';
import { playFeedback } from '../feedback-events';
import { FIRST_MOMENTS } from '../first-moments';
import { buildHomeModel, type HomeActions, type HomeReadyModel } from '../home-model';
import { LivingHome, type HomeGardenArt } from '../living-home';
import { chromeOf } from '../use-sky-chrome';

jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));

// The garden the screen talks to: what it was last told, and the controls it gave.
let living: LivingGarden | undefined;
jest.mock('@/features/garden', () => {
  const actual = jest.requireActual<typeof import('@/features/garden')>('@/features/garden');
  return {
    ...actual,
    GardenView3D: (props: { living?: LivingGarden }) => {
      living = props.living;
      return null;
    },
  };
});

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

/** A reader of `pages` pages in order, the last `today` of them today, the others the day before. */
function readerOf(pages: number, today: number, goal = 5): HomeReadyModel {
  let journal = EMPTY_JOURNAL;
  for (let page = 1; page <= pages; page += 1) {
    journal = recordPageRead(journal, {
      page,
      date: page > pages - today ? TODAY : addDays(TODAY, -1),
    });
  }
  return buildHomeModel({
    journal,
    settings: {
      dailyGoalPages: goal,
      userSeed: READING_HISTORY_CONFIG.userSeed,
      lastOpenedPage: null,
      pauses: [],
    },
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

function memory(initial: string | null = null): KeyValueStorage & { text: () => string | null } {
  let kept = initial;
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

function home(
  model: HomeReadyModel,
  isFocused: boolean,
  storage: KeyValueStorage | null,
  gardenArt?: HomeGardenArt,
) {
  return (
    <LivingHome
      gardenArt={gardenArt}
      model={model}
      actions={ACTIONS}
      today={TODAY}
      neighbours={{ status: 'signed-out' }}
      isFocused={isFocused}
      chrome={chromeOf(skyStateAt(12), 'light')}
      sunNotice={null}
      firstMomentsStorage={storage}
    />
  );
}

/** The home screen left for the reader with `before`, then back in front with `after`. */
async function backFromReading(
  before: HomeReadyModel,
  after: HomeReadyModel,
  storage: KeyValueStorage | null,
) {
  const view = await render(home(before, true, storage));
  // The header is laid out: the words on glass go under it.
  await fireEvent(screen.getByTestId('home-top', { includeHiddenElements: true }), 'layout', {
    nativeEvent: { layout: { x: 0, y: 59, width: 393, height: 96 } },
  });
  // The device answers what was already seen.
  await act(async () => undefined);
  await view.rerender(home(before, false, storage));
  await view.rerender(home(after, false, storage));
  await view.rerender(home(after, true, storage));
  return view;
}

const word = () => screen.queryByTestId('home-drop-word', { includeHiddenElements: true });
const announce = () => jest.mocked(AccessibilityInfo.announceForAccessibility);

beforeEach(async () => {
  jest.useFakeTimers();
  living = undefined;
  jest.mocked(playFeedback).mockClear();
  announce().mockClear();
  await showLanguage('fr');
});
afterEach(async () => {
  jest.useRealTimers();
  await resetDeviceConditions();
});

/** The drop of the return glide: the camera leaves, the drop lands, the camera comes back. */
async function playGlide(moment: Parameters<NonNullable<LivingGarden['onGrow']>>[0]) {
  const garden = living;
  if (garden === undefined) throw new Error('no garden');
  await act(async () => garden.onGlideChange?.(true));
  await act(async () => {
    garden.beforeGrow?.({ x: 196, y: 426 }, () => garden.onGrow?.(moment));
  });
  // The drop forms and falls.
  await act(async () => jest.advanceTimersByTime(2000));
  return {
    comeBack: async () => {
      await act(async () => living?.onGlideChange?.(false));
    },
  };
}

describe('what the garden is told', () => {
  it('day one: the whole island, the whole plan, the ring on the basin, calm water', async () => {
    await render(home(readerOf(0, 0), true, null));
    expect(living?.framing).toBe('island');
    expect(living?.plan).toEqual([true, true, true, true, true, true]);
    expect(living?.growthRing).toBe('pulse');
    expect(living?.growthRingPlace).toBe('centre');
    expect(living?.waterMood).toBe('calm');
  });

  it('six pages, the goal reached: the beds’ traces, the ring on what grows, golden water', async () => {
    await render(home(readerOf(6, 6), true, null));
    expect(living?.framing).toBe('island');
    expect(living?.plan).toEqual([true, true, true, true, false, false]);
    expect(living?.growthRingPlace).toBe('growth');
    expect(living?.waterMood).toBe('golden');
  });

  it('the first bed finished: the close garden, three traces left; the morning after, calm water', async () => {
    await render(home(readerOf(31, 0), true, null));
    expect(living?.framing).toBe('close');
    expect(living?.plan).toEqual([true, true, true, false, false, false]);
    expect(living?.waterMood).toBe('calm');
  });

  // The route always gives the art of the person's level (`useGardenArt`): for the first garden,
  // the art in the app, with no cast. The plan was kept only when no art was given at all, which
  // the tests and the render tool did and the app never does: on the phone the plan went with
  // the first page (simulator photographs of 5 December 2026, D117).
  it('keeps the plan on what has not grown when the route gives the first garden’s own art', async () => {
    const firstGarden: HomeGardenArt = { art: LEVEL_1_ART, tint: null };
    await render(home(readerOf(6, 6), true, null, firstGarden));
    expect(living?.plan).toEqual([true, true, true, true, false, false]);
    await render(home(readerOf(31, 0), true, null, firstGarden));
    expect(living?.plan).toEqual([true, true, true, false, false, false]);
  });

  it('keeps only the plan of day one on a garden of another level, or on its placeholder', async () => {
    // Another level's beds are not where the first garden's are.
    const other: HomeGardenArt = {
      art: { ...LEVEL_1_ART, key: 'level-2' } satisfies GardenArt,
      tint: null,
    };
    await render(home(readerOf(0, 0), true, null, other));
    expect(living?.plan).toEqual([true, true, true, true, true, true]);
    await render(home(readerOf(6, 6), true, null, other));
    expect(living?.plan ?? null).toBeNull();
    // The first garden's pictures under another level's colour cast, while its own art loads.
    const placeholder: HomeGardenArt = {
      art: LEVEL_1_ART,
      tint: { color: 'white', opacity: 0.38 },
    };
    await render(home(readerOf(6, 6), true, null, placeholder));
    expect(living?.plan ?? null).toBeNull();
  });

  it('stands the ring still with Reduce Motion', async () => {
    setDeviceConditions({ reducedMotion: true });
    await render(home(readerOf(0, 0), true, null));
    await act(async () => undefined);
    expect(living?.growthRing).toBe('still');
  });
});

describe('« La première eau », back from the very first page', () => {
  it('tells VoiceOver at once, with where the reading stands', async () => {
    await backFromReading(readerOf(0, 0), readerOf(1, 1), memory());
    expect(announce()).toHaveBeenCalledTimes(1);
    // « Hizb 1 : 1 page sur 11 », with the locale's own space before the colon.
    expect(announce()).toHaveBeenLastCalledWith(
      expect.stringMatching(/^La première eau de ton jardin, Hizb 1\s: 1 page sur 11$/u),
    );
  });

  it('plays the sound of water when the drop lands, and shows its word once the camera is back', async () => {
    const storage = memory();
    await backFromReading(readerOf(0, 0), readerOf(1, 1), storage);
    // The basin's circles wait for the drop.
    expect(living?.plan).toEqual([true, true, true, true, true, true]);
    const glide = await playGlide('first-water');
    expect(playFeedback).toHaveBeenCalledWith('splash');
    expect(playFeedback).not.toHaveBeenCalledWith('grow');
    // The count has moved on, the circles are the water's edge; the word waits for the header.
    expect(living?.plan).toEqual([true, true, true, true, false, false]);
    expect(living?.waterMood).toBe('running');
    expect(word()).toBeNull();
    await glide.comeBack();
    expect(word()).toHaveTextContent('La première eau de ton jardin');
    // Two seconds, then it goes.
    await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.wordShowMs + 50));
    expect(word()).toBeNull();
    // Said once to VoiceOver, on the way back: not again with the word.
    expect(announce()).toHaveBeenCalledTimes(1);
    expect(storage.text()).toContain('"water":true');
  });

  it('is seen once in the life of a garden: every page after keeps « Une goutte pour les canaux »', async () => {
    const storage = memory('{"water":true}');
    await backFromReading(readerOf(0, 0), readerOf(1, 1), storage);
    await playGlide('first-water');
    expect(word()).toHaveTextContent('Une goutte pour les canaux');
    expect(announce()).toHaveBeenLastCalledWith('Une goutte pour les canaux');
  });

  it('keeps the validated moment for the second page', async () => {
    const storage = memory();
    await backFromReading(readerOf(1, 1), readerOf(2, 2), storage);
    await playGlide('page');
    expect(playFeedback).toHaveBeenCalledWith('grow');
    expect(word()).toHaveTextContent('Une goutte pour les canaux');
    expect(storage.text()).toBeNull();
  });

  it('with Reduce Motion (no glide): the words come a little after the return, then the word on glass', async () => {
    const storage = memory();
    await backFromReading(readerOf(0, 0), readerOf(1, 1), storage);
    expect(screen.getByTestId('home-subtitle')).toHaveTextContent(
      'Ta première page fait couler l’eau.',
    );
    await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.withoutDropMs));
    expect(screen.getByTestId('home-subtitle')).toHaveTextContent(/^Hizb 1\s: 1 page sur 11$/u);
    expect(word()).toBeNull();
    await act(async () => jest.advanceTimersByTime(FIRST_WATER.reducedFadeMs));
    expect(word()).toHaveTextContent('La première eau de ton jardin');
    await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.wordShowMs + 50));
    expect(word()).toBeNull();
    expect(storage.text()).toContain('"water":true');
  });

  it('shows nothing of it to someone whose device has not answered what was seen', async () => {
    await backFromReading(readerOf(0, 0), readerOf(1, 1), null);
    expect(announce()).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(3000));
    expect(word()).toBeNull();
  });
});

describe('the first goal reached', () => {
  it('says that nothing more is asked, with a success in the hand and no sound, once', async () => {
    const storage = memory('{"water":true}');
    await backFromReading(readerOf(4, 4), readerOf(5, 5), storage);
    const glide = await playGlide('page');
    expect(playFeedback).toHaveBeenCalledWith('grow');
    expect(playFeedback).not.toHaveBeenCalledWith('goal');
    // As the line of the day turns to gold.
    await act(async () => jest.advanceTimersByTime(FIRST_MOMENTS.goalAfterDropMs));
    expect(playFeedback).toHaveBeenCalledWith('goal');
    expect(living?.waterMood).toBe('golden');
    await glide.comeBack();
    expect(word()).toHaveTextContent('Rien de plus n’est demandé aujourd’hui');
    expect(announce()).toHaveBeenLastCalledWith('Rien de plus n’est demandé aujourd’hui');
    expect(storage.text()).toContain('"goal":true');
  });

  it('keeps the drop’s word and no haptic of its own the days after', async () => {
    const storage = memory('{"water":true,"goal":true}');
    await backFromReading(readerOf(4, 4), readerOf(5, 5), storage);
    await playGlide('page');
    await act(async () => jest.advanceTimersByTime(FIRST_MOMENTS.goalAfterDropMs * 2));
    expect(playFeedback).not.toHaveBeenCalledWith('goal');
    expect(word()).toHaveTextContent('Une goutte pour les canaux');
  });

  it('says both, the water first, when the very first page reaches the goal', async () => {
    const storage = memory();
    await backFromReading(readerOf(0, 0, 1), readerOf(1, 1, 1), storage);
    const glide = await playGlide('first-water');
    await glide.comeBack();
    expect(word()).toHaveTextContent('La première eau de ton jardin');
    await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.wordShowMs + 50));
    expect(word()).toHaveTextContent('Rien de plus n’est demandé aujourd’hui');
  });
});

describe('a finished hizb', () => {
  it('celebrates when the drop lands, and tells who waits for the garden’s moment', async () => {
    const onGardenMoment = jest.fn();
    const before = readerOf(10, 4);
    const after = readerOf(11, 5);
    const view = await render(
      <LivingHome
        model={before}
        actions={ACTIONS}
        today={TODAY}
        neighbours={{ status: 'signed-out' }}
        isFocused={false}
        chrome={chromeOf(skyStateAt(12), 'light')}
        sunNotice={null}
        firstMomentsStorage={null}
        onGardenMoment={onGardenMoment}
      />,
    );
    await view.rerender(
      <LivingHome
        model={after}
        actions={ACTIONS}
        today={TODAY}
        neighbours={{ status: 'signed-out' }}
        isFocused
        chrome={chromeOf(skyStateAt(12), 'light')}
        sunNotice={null}
        firstMomentsStorage={null}
        onGardenMoment={onGardenMoment}
      />,
    );
    const glide = await playGlide('hizb-done');
    expect(onGardenMoment).toHaveBeenLastCalledWith(true);
    expect(playFeedback).toHaveBeenCalledWith('celebrate');
    expect(playFeedback).not.toHaveBeenCalledWith('grow');
    await glide.comeBack();
    expect(onGardenMoment).toHaveBeenLastCalledWith(false);
  });
});

describe('« Appuie longuement… » waits for the moments of the first day (D115)', () => {
  const tip = () => screen.queryByTestId('home-contemplate-tip', { includeHiddenElements: true });

  /** As `backFromReading`, with a device that has never shown the tip. */
  async function backWithTip(before: HomeReadyModel, after: HomeReadyModel) {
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
    const view = await render(at(before, true));
    await fireEvent(screen.getByTestId('home-top', { includeHiddenElements: true }), 'layout', {
      nativeEvent: { layout: { x: 0, y: 59, width: 393, height: 96 } },
    });
    await act(async () => undefined);
    await view.rerender(at(before, false));
    await view.rerender(at(after, false));
    await view.rerender(at(after, true));
    await act(async () => undefined);
  }

  it('never comes during « La première eau » nor over its word: after them, alone', async () => {
    await backWithTip(readerOf(0, 0), readerOf(1, 1));
    // The camera leaves for the basin: nothing else on the screen while it is away.
    const glide = await playGlide('first-water');
    await act(async () => jest.advanceTimersByTime(3000));
    expect(tip()).toBeNull();
    await glide.comeBack();
    expect(word()).toHaveTextContent('La première eau de ton jardin');
    expect(tip()).toBeNull();
    await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.wordShowMs + 50));
    expect(word()).toBeNull();
    expect(tip()).toBeNull();
    // The moment and its word are over: the tip may come, on its own.
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs));
    expect(tip()).not.toBeNull();
    expect(word()).toBeNull();
  });

  // The account flow lies over the garden on its veil (D118: the invitation rises at an
  // opening). A tip that rose behind it was used up unseen: shown once, it never comes again.
  it('never rises, and is not used up, behind the account flow: it waits for it to close', async () => {
    const tips = memory();
    const at = (model: HomeReadyModel) => (
      <LivingHome
        model={model}
        actions={ACTIONS}
        today={TODAY}
        neighbours={{ status: 'signed-out' }}
        isFocused
        chrome={chromeOf(skyStateAt(12), 'light')}
        sunNotice={null}
        firstMomentsStorage={memory('{"water":true,"goal":true}')}
        contemplateTipStorage={tips}
      />
    );
    await act(async () => openAccountFlow({ kind: 'choice' }));
    try {
      await render(at(readerOf(6, 1)));
      await fireEvent(screen.getByTestId('home-top', { includeHiddenElements: true }), 'layout', {
        nativeEvent: { layout: { x: 0, y: 59, width: 393, height: 96 } },
      });
      await act(async () => undefined);
      await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs + 5000));
      expect(tip()).toBeNull();
      // Not marked as seen: nobody saw it.
      expect(tips.text()).toBeNull();
      await act(async () => closeAccountFlow());
      expect(tip()).toBeNull();
      await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs + 50));
      expect(tip()).not.toBeNull();
      expect(tips.text()).toBe('1');
      // The flow opens over a tip that is shown: the tip steps aside.
      await act(async () => openAccountFlow({ kind: 'choice' }));
      expect(tip()).toBeNull();
    } finally {
      await act(async () => closeAccountFlow());
    }
  });
});

describe('the home screen says when it is calm (the check photographs it then, D117)', () => {
  const isCalm = () => getHandle<() => boolean>('home-rest')?.();
  afterEach(closeHandles);

  /** The header and the dock have their place: the screen is laid out. */
  async function layOut() {
    await fireEvent(screen.getByTestId('home-top', { includeHiddenElements: true }), 'layout', {
      nativeEvent: { layout: { x: 0, y: 59, width: 393, height: 96 } },
    });
    await fireEvent(screen.getByTestId('home-dock', { includeHiddenElements: true }), 'layout', {
      nativeEvent: { layout: { x: 0, y: 640, width: 393, height: 130 } },
    });
    await act(async () => undefined);
  }

  it('is calm once laid out, with what was seen known and nothing waiting', async () => {
    openHandles();
    await render(home(readerOf(6, 1), true, memory('{"water":true,"goal":true}')));
    // Not before the device has said what was seen, nor before the header has its place.
    expect(isCalm()).toBe(false);
    await layOut();
    expect(isCalm()).toBe(true);
  });

  it('is not calm from the return to the end of « La première eau » and of its word', async () => {
    openHandles();
    await backFromReading(readerOf(0, 0), readerOf(1, 1), memory());
    await layOut();
    // The count waits for its drop.
    expect(isCalm()).toBe(false);
    const glide = await playGlide('first-water');
    expect(isCalm()).toBe(false);
    await glide.comeBack();
    // The word on glass: « La première eau de ton jardin ».
    expect(word()).not.toBeNull();
    expect(isCalm()).toBe(false);
    await act(async () => jest.advanceTimersByTime(DROP_HOME_MOTION.wordShowMs + 50));
    expect(isCalm()).toBe(true);
  });

  it('is not calm while « Appuie longuement… » waits to rise or is shown', async () => {
    openHandles();
    // A phone that has never shown the tip: it rises once the garden is calm, on the second day.
    await render(
      <LivingHome
        model={readerOf(6, 1)}
        actions={ACTIONS}
        today={TODAY}
        neighbours={{ status: 'signed-out' }}
        isFocused
        chrome={chromeOf(skyStateAt(12), 'light')}
        sunNotice={null}
        firstMomentsStorage={memory('{"water":true,"goal":true}')}
        contemplateTipStorage={memory()}
      />,
    );
    await layOut();
    expect(isCalm()).toBe(false);
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs + 50));
    expect(isCalm()).toBe(false);
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.visibleMs + 50));
    expect(isCalm()).toBe(true);
  });

  it('keeps nothing outside the check', async () => {
    await render(home(readerOf(6, 1), true, null));
    expect(getHandle('home-rest')).toBeUndefined();
  });
});
