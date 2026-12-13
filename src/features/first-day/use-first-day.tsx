import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, useColorScheme, useWindowDimensions } from 'react-native';

import type { NotificationPermissions } from '@/data/notifications';
import type { GardenState } from '@/domain/garden';
import { playFeedback, playHaptic } from '@/features/feedback';
import {
  earthPlanShown,
  gardenStage,
  plantKey,
  previewGardenState,
  type GardenAnchors,
  type GardenControls,
} from '@/features/garden';
// Deep import: when the entrance of the day's first opening is gone (D149).
import { isEntranceShown, onEntranceGone } from '@/features/launch/launch-session';
import { useSkyChrome, type HomeReadyModel, type HomeStory, type SkyChrome } from '@/features/home';
// Deep import: the handles of the iOS check (a file that imports nothing; keeps nothing elsewhere).
import { publishHandle } from '@/features/screen-check/handles';
import { FIRST_DAY_GOAL, useOnboarding } from '@/features/onboarding';
// Deep import: how long the drop's splash lasts (the entrance's, D149).
import { ENTRANCE } from '@/features/launch/config';
import { dropTimings, type DropTimings, type Point } from '@/features/reader/drop-moment';
import { useAppStore } from '@/store';
import { motion, spacing, useReducedMotion, useSafeInsets } from '@/ui';

import { FIRST_DAY_MOTION } from './config';
import { cubicBezier } from './easing';
import { firstDayShowsTabBar } from './first-day-session';
import { GoalSheet } from './goal-sheet';
import { LightDrop } from './light-drop';
import {
  advanceStory,
  startStory,
  storyScene,
  type StoryRest,
  type StoryScene,
  type StoryState,
} from './story';
import { blendChrome, storyChromeOf } from './story-sky';
import { SkipButton, StoryFoot, StoryLineText, createLiveHizb } from './story-parts';

const WATER_FLOWING = 2;
const SPREAD_EASE = cubicBezier(motion.curves.out);
const SKY_EASE = cubicBezier(motion.curves.inOut);

export interface FirstDayOptions {
  /** The home's model: the person's own day one, and the variant of their garden. */
  readonly model: HomeReadyModel | null;
  readonly notifications: NotificationPermissions;
  /** The iOS check opens the story at one of its resting moments; null everywhere else. */
  readonly startAt?: StoryRest | null;
}

/** The sky moves to a new one over `ms` (its colours are worked out in steps, D150). */
function useChromeTween(target: SkyChrome, ms: number): SkyChrome {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (from === target) return undefined;
    const start = Date.now();
    const timer = setInterval(() => {
      const k = Math.min(1, (Date.now() - start) / Math.max(ms, FIRST_DAY_MOTION.skyStepMs));
      const next = k >= 1 ? target : blendChrome(from, target, SKY_EASE(k));
      current.current = next;
      setShown(next);
      if (k >= 1) clearInterval(timer);
    }, FIRST_DAY_MOTION.skyStepMs);
    return () => clearInterval(timer);
  }, [target, ms]);
  return shown;
}

/** The phases the story waits in for the person (the iOS check photographs them). */
function isRestingPhase(state: StoryState): boolean {
  if (state.phase === 'drying') return state.hasDried;
  return (
    state.phase === 'earth' ||
    state.phase === 'lake' ||
    state.phase === 'growing' ||
    state.phase === 'goal'
  );
}

/**
 * The first day told by the home itself (D150): decided once, when the home first shows, from
 * whether the introduction was ever finished; then the four moments, the garden's controls, the
 * goal's sheet. Returns what the home shows in place of its model, or undefined: no story (every
 * day but the first), or the story is over and the home is already there.
 */
export function useFirstDayStory({
  model,
  notifications,
  startAt = null,
}: FirstDayOptions): HomeStory | undefined {
  const { t } = useTranslation('onboarding');
  const completed = useAppStore((state) => state.settings.onboardingCompleted);
  const [tells] = useState(() => !completed || startAt !== null);
  const [state, dispatch] = useReducer(advanceStory, startAt ?? 'earth', startStory);
  const scene = storyScene(state);
  const isMotionReduced = useReducedMotion();
  const insets = useSafeInsets();
  const windowSize = useWindowDimensions();
  const device = useColorScheme() === 'dark' ? 'dark' : 'light';
  const now = useSkyChrome();
  const [live] = useState(createLiveHizb);
  const controls = useRef<GardenControls | null>(null);
  const basin = useRef<Point | null>(null);
  const [drop, setDrop] = useState<{ from: Point; to: Point; timings: DropTimings } | null>(null);
  const [sheetTop, setSheetTop] = useState<number | null>(null);
  const variant = model?.garden.variant;
  // The entrance comes down onto the bare earth (D149): the gold ring, the plan and « Touche la
  // terre. » wait for it to be gone; nothing is touched through the mist.
  const isEntering = useSyncExternalStore(onEntranceGone, isEntranceShown, isEntranceShown);

  const stageOf = useCallback(
    (hizbCompleted: number, daysWithoutReading = 0) =>
      gardenStage(previewGardenState({ hizbCompleted, daysWithoutReading, variant })),
    [variant],
  );

  // The goal's sheet: the onboarding's own rules for the pace, the reminder and the alert.
  const goal = useOnboarding({
    notifications,
    introduction: FIRST_DAY_GOAL,
    onFinished: () => dispatch({ type: 'finish' }),
  });

  // The tab bar comes back with the home, as the sheet goes down.
  const isTelling = tells && state.phase !== 'done';
  useEffect(() => {
    firstDayShowsTabBar(!isTelling || state.phase === 'leaving');
    return () => firstDayShowsTabBar(true);
  }, [isTelling, state.phase]);

  // The moment's words are said to VoiceOver as they change (voiceover.md: what changed).
  const { title, text } = scene.words;
  useEffect(() => {
    if (!isTelling || title === null) return;
    AccessibilityInfo.announceForAccessibility(
      [t(title), text === null ? null : t(text)].filter((x) => x !== null).join(' '),
    );
  }, [isTelling, title, text, t]);

  // The drop falls from the sky into the basin, then the water comes.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(setTimeout(run, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const land = useCallback(() => {
    // The drop stays for its flash and its two rings, then goes.
    later(ENTRANCE.splash.to - ENTRANCE.splash.from, () => setDrop(null));
    // The splash of the validated mockup and a light impact, on the frame of the landing
    // (apple-design § 13: one cause, the same frame).
    playFeedback('splash');
    playHaptic('light');
    dispatch({ type: 'dropLanded' });
  }, [later]);

  const touchEarth = useCallback(() => {
    if (state.phase !== 'earth') return;
    dispatch({ type: 'touchEarth' });
    const to = basin.current;
    // With Reduce Motion nothing falls: the water comes by a fade (apple-design § 14).
    if (isMotionReduced || to === null) {
      land();
      return;
    }
    const from = { x: to.x, y: insets.top + spacing.xxl };
    const timings = dropTimings(from.y, to.y);
    setDrop({ from, to, timings });
    later(timings.totalMs, land);
  }, [state.phase, isMotionReduced, insets.top, later, land]);

  // The water fills the channels, then floods the plain into the lake while the day rises.
  useEffect(() => {
    if (state.phase !== 'water') return;
    // Not drawn yet (the 3D starts once the entrance is gone, D149): the moments keep their time
    // on clocks, and the still picture shows each stage.
    const drawn = controls.current;
    const garden = drawn !== null && drawn.isDrawn() ? drawn : null;
    const flood = () => {
      if (garden === null) later(FIRST_DAY_MOTION.floodMs, () => dispatch({ type: 'flooded' }));
      else
        garden.spreadGround(FIRST_DAY_MOTION.floodMs, SPREAD_EASE, () =>
          dispatch({ type: 'flooded' }),
        );
      dispatch({ type: 'waterFilled' });
    };
    if (garden === null) {
      later(FIRST_DAY_MOTION.waterFillMs, flood);
      return;
    }
    const cycle = previewGardenState({ hizbCompleted: 0, variant }).variant.cycle;
    garden.playInPlace(
      [{ plant: plantKey(cycle, 1), hizb: 1, from: 0, to: 1 }],
      FIRST_DAY_MOTION.waterFillMs,
      flood,
    );
  }, [state.phase, later, variant]);

  // Without the finger, time goes on: a day at a time, then the goal once it is read.
  // The iOS check holds the moment it opened at: the drought it photographs does not move on.
  const holds = startAt !== null;
  useEffect(() => {
    if (state.phase !== 'drying' || (holds && state.hasDried)) return undefined;
    const timer = state.hasDried
      ? setTimeout(() => dispatch({ type: 'continue' }), FIRST_DAY_MOTION.driedReadMs)
      : setTimeout(() => dispatch({ type: 'dayPassed' }), FIRST_DAY_MOTION.dayMs);
    return () => clearTimeout(timer);
  }, [state.phase, state.days, state.hasDried, holds]);

  // The stage the finger showed gives way to the story's own once the finger has left.
  useEffect(() => {
    if (
      scene.garden.hizbCompleted === 0 &&
      state.phase !== 'earth' &&
      state.phase !== 'drop' &&
      state.phase !== 'water'
    )
      controls.current?.endStory();
    else if (state.phase !== 'growing') controls.current?.previewStage(null);
  }, [state.phase, state.days, scene.garden.hizbCompleted]);

  const onHold = useCallback(
    (hizb: number) => {
      live.set(hizb);
      controls.current?.previewStage(stageOf(hizb));
      dispatch({ type: 'holdThread', hizb });
    },
    [live, stageOf],
  );
  const onMove = useCallback(
    (hizb: number) => {
      live.set(hizb);
      controls.current?.previewStage(stageOf(hizb));
    },
    [live, stageOf],
  );
  const onRelease = useCallback(() => {
    const hizb = live.get();
    if (hizb !== null) dispatch({ type: 'moveThread', hizb });
    dispatch({ type: 'releaseThread' });
    live.set(null);
  }, [live]);

  // The iOS check's crash hunt plays the first day through these, the handlers the gestures call
  // (D152). Nothing is kept in any build but the check's (`publishHandle`).
  const skip = useCallback(() => dispatch({ type: 'skip' }), []);
  // D155: the hunt waits as long as the story moves: its phase, its days, its hizb.
  const progress = `${state.phase}:${state.days}:${state.hizb}`;
  const latest = useRef({
    phase: state.phase,
    progress,
    touchEarth,
    onHold,
    onMove,
    onRelease,
    skip,
    goal,
  });
  useEffect(() => {
    latest.current = {
      phase: state.phase,
      progress,
      touchEarth,
      onHold,
      onMove,
      onRelease,
      skip,
      goal,
    };
  });
  useEffect(
    () =>
      publishHandle('first-day', {
        phase: () => latest.current.phase,
        progress: () => latest.current.progress,
        touchEarth: () => latest.current.touchEarth(),
        // « Passer », the button the story shows before the goal (D155: a reader in a hurry).
        skip: () => latest.current.skip(),
        hold: (hizb: number) => latest.current.onHold(hizb),
        move: (hizb: number) => latest.current.onMove(hizb),
        release: () => latest.current.onRelease(),
        chooseGoal: (kind: Parameters<typeof goal.actions.chooseGoal>[0]) =>
          latest.current.goal.actions.chooseGoal(kind),
        remindOff: () => latest.current.goal.actions.setRemind(false),
        finish: () => latest.current.goal.actions.finish(),
      }),
    // Published once: the handle reads the latest handlers itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // The sky of the moment, and how long it takes to get there.
  const sky = scene.sky;
  const skyKey = sky.kind === 'drought' ? `drought-${sky.share}` : sky.kind;
  // What lies under the instruction and the thread: the veil it needs (D152). The drought's dry
  // earth counts as earth from its first day: the thicker veil, never too thin.
  const footGround = scene.ground === 'lake' ? 'lake' : 'earth';
  const target = useMemo(
    () => storyChromeOf(sky, device, now, footGround),
    // `sky` as its key: a new object with the same sky changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [skyKey, device, now, footGround],
  );
  const skyMs = isMotionReduced
    ? FIRST_DAY_MOTION.reducedFadeMs
    : sky.kind === 'sunrise'
      ? FIRST_DAY_MOTION.floodMs
      : sky.kind === 'drought'
        ? FIRST_DAY_MOTION.dayMs
        : FIRST_DAY_MOTION.sheetMs;
  const chrome = useChromeTween(target, skyMs);

  const garden = useMemo<GardenState | null>(() => {
    if (model === null) return null;
    const { hizbCompleted, daysWithoutReading } = scene.garden;
    if (hizbCompleted === 0) return model.garden;
    return previewGardenState({ hizbCompleted, daysWithoutReading, variant });
  }, [model, scene.garden, variant]);

  const onControls = useCallback((next: GardenControls | null) => {
    controls.current = next;
  }, []);
  const onAnchors = useCallback((anchors: GardenAnchors | null) => {
    basin.current = anchors === null ? null : { x: anchors.centre.x, y: anchors.centre.y };
  }, []);
  const onContinue = useCallback(() => dispatch({ type: 'continue' }), []);
  const onLeft = useCallback(() => dispatch({ type: 'left' }), []);

  if (!isTelling || model === null || garden === null) return undefined;
  const ground =
    scene.ground === 'dry-if-thirsty'
      ? gardenStage(garden).water === WATER_FLOWING
        ? 'lake'
        : 'dry'
      : scene.ground;
  const hasSheet = state.phase === 'goal' || state.phase === 'leaving';
  return {
    chrome,
    garden,
    ground,
    framing: scene.framing,
    plan:
      scene.plan === 'day-one' && !isEntering
        ? earthPlanShown({ hizbCompleted: 0, hasFirstWater: false })
        : null,
    ring:
      scene.ring === 'centre' && !isEntering
        ? { shows: true, place: 'centre' }
        : { shows: false, place: 'growth' },
    waterMood: scene.waterMood,
    sceneLabel: sceneLabelOf(scene, t),
    header: {
      line: <StoryLineText line={scene.line} live={live} />,
      trailing: scene.canSkip ? <SkipButton onSkip={skip} /> : null,
      title: title === null ? null : t(title),
      subtitle: text === null ? null : t(text),
    },
    foot: (
      <StoryFoot
        scene={scene}
        hizb={state.hizb}
        onTouchEarth={touchEarth}
        onHold={onHold}
        onMove={onMove}
        onRelease={onRelease}
        onContinue={onContinue}
        isMotionReduced={isMotionReduced}
      />
    ),
    overlay: (
      <>
        {drop === null ? null : (
          <LightDrop
            from={drop.from}
            to={drop.to}
            fallMs={drop.timings.totalMs}
            width={windowSize.width}
            height={windowSize.height}
          />
        )}
        {hasSheet ? (
          <GoalSheet
            model={goal.model}
            actions={goal.actions}
            appearance={chrome.appearance}
            isShown={state.phase === 'goal'}
            isMotionReduced={isMotionReduced}
            onTop={setSheetTop}
            onLeft={onLeft}
          />
        ) : null}
      </>
    ),
    roomBottom: hasSheet ? sheetTop : null,
    onGardenTouch: state.phase === 'earth' && !isEntering ? touchEarth : null,
    landsLaunch: state.phase === 'earth',
    onControls,
    onAnchors,
    isAtRest: isRestingPhase(state) && (!hasSheet || sheetTop !== null),
  };
}

function sceneLabelOf(scene: StoryScene, t: TFunction<'onboarding'>): string {
  const { hizbCompleted, daysWithoutReading } = scene.garden;
  if (hizbCompleted === 0) return t('scenes.bareEarth');
  if (daysWithoutReading > 0) return t('scenes.drought', { count: daysWithoutReading });
  return t('scenes.garden', { hizb: hizbCompleted });
}
