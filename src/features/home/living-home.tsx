import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type HostInstance,
  type LayoutChangeEvent,
  type LayoutRectangle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { LocalDate } from '@/domain/shared/local-date';
import type { KeyValueStorage } from '@/store';
import type { SunNotice } from '@/domain/sun';
import { useAccountFlowRequest } from '@/features/account';
import {
  FIRST_WATER,
  GardenView3D,
  SkyLights,
  gardenLifeOf,
  mixHex,
  type GardenArt,
  type GardenControls,
  type GardenSceneTint,
  type GrowthMoment,
  type LivingGarden,
  type StageRoom,
} from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import { GardenWaiting } from '@/features/gardens/garden-waiting';
import { screenCheckLaunch } from '@/features/screen-check';
import { publishHandle } from '@/features/screen-check/handles';
import { DropOverlay } from '@/features/reader/drop-overlay';
import {
  AppearanceScope,
  AppText,
  GlassSurface,
  Icon,
  ScrollEdgeVeil,
  SkyGradient,
  colorValuesFor,
  getWritingDirection,
  layout,
  pieceSizes,
  spacing,
  useReducedMotion,
  useSafeInsets,
  useStatusBarStyle,
} from '@/ui';

import { CONTEMPLATE_MOTION, DROP_HOME_MOTION, HOME_MOTION, HOME_SYMBOLS } from './config';
import { ContemplateLayer, useContemplation } from './contemplate-layer';
import { ContemplateTip, useContemplateTip } from './contemplate-tip';
import { useLaunchWords } from './use-launch-words';
import {
  FIRST_MOMENTS,
  feedbackOfMoment,
  isFirstGoalReached,
  isFirstWaterComing,
  wordsAfterMoment,
  type MomentWord,
} from './first-moments';
import {
  beforeFirstDrop,
  homeFramingOf,
  homeGardenOf,
  homeGroundOf,
  homePlanOf,
  homeRingOf,
  homeSceneLabelOf,
  isFirstGardenArt,
  waterMoodOf,
} from './home-garden';
import { useFirstMoments } from './use-first-moments';
import { signatureInkOf } from './contemplation';
import { formatInlineDate, formatClockTime } from './format-date';
import { playFeedback } from './feedback-events';
import { FriendsChip, hasFriendLine } from './friends-chip';
import { GardenPanel } from './garden-panel';
import { useGardenShare } from './garden-share';
import { HoldRing } from './hold-ring';
import { HomeHeader, type HomeHeaderProps } from './home-header';
import type { HomeActions, HomeReadyModel } from './home-model';
import type { HomeStory } from './home-story';
import { homeTitleOf, isFirstDay } from './home-title';
import type { NeighbourGardens } from './neighbours';
import { PassageOverlay } from './transitions/passage-overlay';
import { useHomePassage } from './transitions/use-home-passage';
import { homeSkyBodyCentre } from './sky-place';
import { homeHorizonY } from '@/features/garden/garden3d/ground-bed';
import { homeLineOf, homeLineText } from './sky-line';
import { useDropHome } from './use-drop-home';
import { useShownPages } from './use-shown-pages';
import { dropWordKind } from './drop-word';
import { isYoungDrought, skyIsGrey } from './young-garden';
import { skyClock, useSkyChrome, useSunNotice, type SkyChrome } from './use-sky-chrome';

/** The scroll view's padding above the panel (`panelContent`). */
const PANEL_INSET = spacing.sm;
/** How far above the day's reading the foot veil starts to fade in. */
const FOOT_VEIL_FADE = spacing.xxl * 2;

/**
 * The art of a level garden on the home screen (from `useGardenArt` in the route). D162: or none
 * yet, while the garden of the person's level is coming (`loading`) or cannot come (`unavailable`):
 * the garden's place then says so, never with another garden.
 */
export type HomeGardenArt =
  | {
      readonly art: GardenArt;
      readonly tint?: GardenSceneTint | null;
      /** False while only its 3D model is on the device (D162): no still picture yet. */
      readonly hasPictures?: boolean;
      /** Meanwhile, the thumbnails of its level (D163): the shared image is never without garden. */
      readonly pictureArt?: GardenArt;
    }
  | {
      readonly art: null;
      readonly status: 'loading' | 'unavailable';
      readonly retry?: () => void;
    };

export interface LivingHomeProps {
  model: HomeReadyModel;
  actions: HomeActions;
  today: LocalDate;
  neighbours: NeighbourGardens;
  /** The screen is in front: the garden lives, and its growth plays, only then. */
  isFocused: boolean;
  /** Tests give a sky; the app follows the real local hour. */
  chrome?: SkyChrome;
  /** The art of the person's level garden (D46), and its placeholder cast; none: level 1. */
  gardenArt?: HomeGardenArt;
  /** Test builds: the long-press on the date that opens the preview of the states. */
  datePreview?: HomeHeaderProps['datePreview'];
  /** Tests give what the sun does; the app reads the real sun (`useSunNotice`). */
  sunNotice?: SunNotice | null;
  /** The person's name in the app, for the signature of a contemplated garden. */
  selfName?: string | null;
  /**
   * The garden's moment starts (the camera leaves for what grows) or ends: what would cover it,
   * the sheet of a finished hizb, waits for its end (D111).
   */
  onGardenMoment?: (isPlaying: boolean) => void;
  /** Tests give where the moments seen once are kept; the app uses the device's storage. */
  firstMomentsStorage?: KeyValueStorage | null;
  /** Tests give where the tip « Appuie longuement… » is remembered; the app, the device's. */
  contemplateTipStorage?: KeyValueStorage;
  /**
   * A story told by the home itself (D150, the first day): its sky, garden, words and foot in
   * place of the model's, for as long as it lasts. Absent: the home as it is.
   */
  story?: HomeStory;
}

/** A word on glass under the title: the drop's, the first water's, the first goal's (D111). */
interface ShownWord {
  readonly id: number;
  readonly kind: MomentWord;
  readonly text: string;
}

/**
 * The home screen as the owner validated it (docs/design/maquette-wow, 27 November 2026): the
 * garden itself, full screen under the sky of the real hour, edge to edge under the status bar,
 * and no word on it (charter, section 1: the garden is the signature). What the person needs
 * floats over it on glass (liquid-glass.md › Where the material belongs): at the top the day,
 * the title, the streak, the profile and a friend's news; at the bottom the panel of what grows,
 * the day's watering and the two actions. The tab bar stays, the system's.
 *
 * Back from reading, when the garden grew, the camera glides to the plant, which grows one step
 * with a ripple of light, then comes back (`GardenSurface`); the top steps aside meanwhile. Any
 * touch stops it (motion.md › Let people cancel motion).
 */
export function LivingHome({
  model,
  actions,
  today,
  neighbours,
  isFocused,
  chrome: givenChrome,
  gardenArt,
  datePreview,
  sunNotice: givenSunNotice,
  selfName = null,
  onGardenMoment,
  firstMomentsStorage,
  contemplateTipStorage,
  story,
}: LivingHomeProps) {
  const { t, i18n } = useGenderedTranslation('home');
  const { t: tGarden } = useGenderedTranslation('garden');
  const { t: tReader } = useTranslation('reader');
  // A garden that withers: the sky greys with it (planche-02, « Dix jours sans eau », D90). A young
  // garden with no plant yet has nothing to wither: it keeps the sky of the hour (D112).
  // The words of the foot lie on the ground the garden rests on: its veil is worked out on it (D165).
  const skyChrome = useSkyChrome(undefined, skyIsGrey(model), homeGroundOf(model));
  const chrome = story?.chrome ?? givenChrome ?? skyChrome;
  const realSunNotice = useSunNotice();
  const sunNotice = givenSunNotice === undefined ? realSunNotice : givenSunNotice;
  const { sky, appearance } = chrome;
  const isMotionReduced = useReducedMotion();
  const insets = useSafeInsets();
  // The time and the battery follow the sky, not the phone (audit of 27 November 2026, I3); the
  // tab bar follows them. Only while the garden is in front: another tab has its own.
  useStatusBarStyle('tabs', isFocused ? (appearance === 'dark' ? 'light' : 'dark') : null);
  // A young garden waiting for water keeps its ground whole, and never shows the dead earth (D115).
  const modelGarden = useMemo(() => homeGardenOf(model), [model]);
  const garden = story?.garden ?? modelGarden;
  const visibleElements = garden.visibleElements;
  const life = useMemo(
    () => gardenLifeOf(visibleElements, { isLowPower: false, isMotionReduced }),
    [visibleElements, isMotionReduced],
  );

  const controls = useRef<GardenControls | null>(null);
  const tellControls = story?.onControls;
  const onControlsReady = useCallback(
    (next: GardenControls | null) => {
      controls.current = next;
      tellControls?.(next);
    },
    [tellControls],
  );
  const away = useSharedValue(0);
  // The line of the day and the words keep their old count until the drop lands (D90).
  const pages = useShownPages(model, isFocused);
  const { advance, hold: holdPages } = pages;
  // The words on glass under the title, one after the other, two seconds each: the drop's
  // (« Une goutte pour l’oranger », D90), and once in the life of a garden the first water's and
  // the first goal's (D111).
  const [words, setWords] = useState<readonly ShownWord[]>([]);
  const dropWord = words[0] ?? null;
  const nextWordId = useRef(1);
  const growingKind = model.garden.nextElement?.element.kind ?? null;
  const finishedKind = model.garden.lastUnlocked?.kind ?? null;
  // The moment the garden plays: the drop's word names what the drop falls on (D122).
  const grownMoment = useRef<GrowthMoment | null>(null);
  const firsts = useFirstMoments(firstMomentsStorage);
  const { mark: markFirst } = firsts;
  const wordText = useCallback(
    (kind: MomentWord): string | null => {
      if (kind === 'firstWater') return tReader('drop.firstWater');
      if (kind === 'firstGoal') return tReader('drop.firstGoal');
      const element = dropWordKind({
        moment: grownMoment.current,
        growing: growingKind,
        finished: finishedKind,
      });
      return element === null ? null : tReader(`drop.toward.${element}`);
    },
    [tReader, growingKind, finishedKind],
  );
  /** Shows the words, in order, and says them to VoiceOver (the first water was said on return). */
  const sayWords = useCallback(
    (kinds: readonly MomentWord[]) => {
      const said: ShownWord[] = [];
      for (const kind of kinds) {
        const text = wordText(kind);
        if (text === null) continue;
        said.push({ id: nextWordId.current, kind, text });
        nextWordId.current += 1;
        if (kind !== 'firstWater') AccessibilityInfo.announceForAccessibility(text);
      }
      if (said.length > 0) setWords((was) => [...was, ...said]);
    },
    [wordText],
  );
  // What the moment in progress is: the drop landed, the camera is away, words wait for its end.
  const moment = useRef<{ landed: boolean; isGliding: boolean; waiting: MomentWord[] }>({
    landed: false,
    isGliding: false,
    waiting: [],
  });
  // The camera is away for the garden's moment (the screen waits for it to be back).
  const [isGliding, setGliding] = useState(false);
  const wordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onLanded = useCallback(() => {
    moment.current.landed = true;
    advance();
  }, [advance]);
  // The drop of the page read comes home and falls on the tree (v3).
  const dropHome = useDropHome(insets.top, onLanded);
  const { cancel: cancelDrop } = dropHome;
  const onGlideChange = useCallback(
    (isGliding: boolean) => {
      away.set(
        withTiming(isGliding ? 1 : 0, {
          duration: isGliding ? HOME_MOTION.topOutMs : HOME_MOTION.topInMs,
        }),
      );
      moment.current.isGliding = isGliding;
      setGliding(isGliding);
      onGardenMoment?.(isGliding);
      if (isGliding) holdPages();
      else {
        cancelDrop();
        advance();
        // The camera is back, the header too: the words that waited for it show (D111).
        const waiting = moment.current.waiting;
        moment.current.waiting = [];
        sayWords(waiting);
      }
    },
    [away, cancelDrop, holdPages, advance, onGardenMoment, sayWords],
  );
  useEffect(() => {
    if (dropWord === null) return undefined;
    const timer = setTimeout(() => setWords((was) => was.slice(1)), DROP_HOME_MOTION.wordShowMs);
    return () => clearTimeout(timer);
  }, [dropWord]);
  useEffect(
    () => () => {
      if (wordTimer.current !== null) clearTimeout(wordTimer.current);
      if (goalTimer.current !== null) clearTimeout(goalTimer.current);
    },
    [],
  );
  // « La première eau » (D111): back from the very first page. VoiceOver hears it at once, with
  // where the reading stands (« La première eau de ton jardin, Hizb 1 : 1 page sur 11 »); the
  // picture and the word on glass follow the drop.
  const isWaterComing = isFirstWaterComing(
    {
      hizbCompleted: model.hizb.completed,
      growingHizb: model.hizb.inProgress,
      shownRead: pages.shown.growing,
      read: model.growingPages?.read ?? 0,
    },
    firsts.seen,
  );
  const firstWater = useRef(false);
  const growingTotal = model.growingPages?.total ?? 0;
  const growingRead = model.growingPages?.read ?? 0;
  useEffect(() => {
    if (!isWaterComing || !isFocused || firstWater.current) return;
    firstWater.current = true;
    AccessibilityInfo.announceForAccessibility(
      tReader('drop.spoken', {
        title: tReader('drop.firstWater'),
        detail: t('growing.hizbPages', {
          hizb: 1,
          pages: t('growing.pages', { count: growingRead, total: growingTotal }),
        }),
      }),
    );
  }, [isWaterComing, isFocused, tReader, t, growingRead, growingTotal]);
  // The pages shown moved on (the drop landed, or the count caught up without one): the words of
  // the moment, and the first goal reached.
  const shownBefore = useRef(pages.shown);
  const goalPages = model.today.goalPages;
  const { seen: firstsSeen } = firsts;
  useEffect(() => {
    const before = shownBefore.current;
    const now = pages.shown;
    shownBefore.current = now;
    const movedOn = now.today > before.today || (now.growing ?? 0) > (before.growing ?? 0);
    if (!movedOn || !isFocused) return;
    const { landed, isGliding } = moment.current;
    moment.current.landed = false;
    const isFirstWater = firstWater.current;
    firstWater.current = false;
    if (isFirstWater) markFirst('water');
    const isFirstGoal = isFirstGoalReached(
      { before: before.today, now: now.today, goal: goalPages },
      firstsSeen,
    );
    if (isFirstGoal) {
      markFirst('goal');
      // A success in the hand as the line of the day turns to gold, and a wave of light on the
      // plan: after the drop's own touch when there was one (apple-design § 13, one cause each).
      if (goalTimer.current !== null) clearTimeout(goalTimer.current);
      goalTimer.current = setTimeout(
        () => {
          goalTimer.current = null;
          playFeedback('goal');
          controls.current?.wavePlan();
        },
        landed ? FIRST_MOMENTS.goalAfterDropMs : 0,
      );
    }
    const kinds = wordsAfterMoment({ isFirstWater, isFirstGoal, hasElement: landed });
    if (kinds.length === 0) return;
    // The drop's own word shows as it lands (D90). The words seen once wait for the camera to be
    // back; without a glide (Reduce Motion), for the water's short fade.
    if (kinds[0] === 'element') sayWords(kinds);
    else if (isGliding) moment.current.waiting = kinds;
    else {
      if (wordTimer.current !== null) clearTimeout(wordTimer.current);
      wordTimer.current = setTimeout(() => {
        wordTimer.current = null;
        sayWords(kinds);
      }, FIRST_WATER.reducedFadeMs);
    }
  }, [pages.shown, isFocused, goalPages, firstsSeen, markFirst, sayWords]);
  // « Contempler » (v3): hold the garden, nothing is left but the garden, the sky and a signature.
  const contemplation = useContemplation(controls, isMotionReduced, isFocused);
  const { enter: contemplate, hold, pull, pulled, ring } = contemplation;
  // The plan in gold on the earth (rendu 4.5), on what has not grown yet (D111): only the first
  // garden's, whose beds are where the plan draws them.
  const modelPlan = useMemo(
    () => homePlanOf(model, pages.shown.growing, isFirstGardenArt(gardenArt)),
    [model, pages.shown.growing, gardenArt],
  );
  const plan = story === undefined ? modelPlan : story.plan;
  // What grows says itself in the title (D90); its plant has the ring of light, and the basin has
  // it while the first drop is awaited (D111).
  // The words wait for the first drop as the count does: the bare earth's until it lands.
  const title = homeTitleOf(
    beforeFirstDrop(model, pages.shown.growing),
    { home: t, garden: tGarden, language: i18n.language },
    { growingRead: pages.shown.growing },
  );
  // VoiceOver hears the garden in the screen's words: the water during the first hizb (D115).
  const sceneLabel =
    story?.sceneLabel ?? homeSceneLabelOf(model, pages.shown.growing, { home: t, garden: tGarden });
  const lightRing = story?.ring ?? homeRingOf(model);
  const growthRing = lightRing.shows ? (isMotionReduced ? 'still' : 'pulse') : 'hidden';
  const growthRingPlace = lightRing.place;
  // The whole island while nothing has grown, the close garden after (owner, 5 December 2026).
  // The first day's story is framed as its mockup (D150): close for the earth, the water and time.
  const framing = story === undefined ? homeFramingOf(model) : story.framing;
  // The water of the day: calm, running, golden (D111). The count shown waits for the drop.
  const waterMood = story?.waterMood ?? waterMoodOf({ pagesShown: pages.shown.today, goalPages });
  // The place the island rests in (D142): the lake, the dry earth of a thirst, the bare earth.
  const ground = story?.ground ?? homeGroundOf(model);
  const contemplateAction = useMemo(
    () => ({ label: t('contemplate.action'), onActivate: contemplate }),
    [t, contemplate],
  );
  // One sound and one haptic on the frame of the impact, by what the moment is (D111).
  const onGrow = useCallback((growth: GrowthMoment) => {
    grownMoment.current = growth;
    playFeedback(feedbackOfMoment(growth));
  }, []);
  // The room the layout leaves the garden: under the header and the friend line, over the dock,
  // whose top is the line of water. The garden rests close in it (D90), its sides past the screen's. Both are measured in the
  // overlay, which covers the screen from its top: their positions are the screen's, safe area
  // included.
  const [headerBottom, setHeaderBottom] = useState<number | null>(null);
  // Where the friend line lies: the top of its row in the header, and the pill across the screen.
  const [headerTop, setHeaderTop] = useState<number | null>(null);
  const [friendsRowTop, setFriendsRowTop] = useState<number | null>(null);
  const [friendsPill, setFriendsPill] = useState<LayoutRectangle | null>(null);
  const [panelTop, setPanelTop] = useState<number | null>(null);
  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setHeaderTop(y);
    setHeaderBottom(y + height);
  }, []);
  const onPanelLayout = useCallback((event: LayoutChangeEvent) => {
    // The panel starts below the scroll view's own padding.
    setPanelTop(event.nativeEvent.layout.y + PANEL_INSET);
  }, []);
  const onFriendsRowLayout = useCallback((event: LayoutChangeEvent) => {
    setFriendsRowTop(event.nativeEvent.layout.y);
  }, []);
  const { width: viewWidth, height: viewHeight } = useWindowDimensions();
  // The bottom of the garden's room (the line of water of the dock, or the story's sheet).
  const homeRoomBottom = story?.roomBottom ?? panelTop;
  const showsFriendLine = hasFriendLine(neighbours);
  // The sun and the moon stand in the sky, at the end of the friend line or under it, never on
  // the words nor behind the trees (audit A à Z, défauts 17 et 18; 01-accueil.jpg).
  const skyBodyCentre = useMemo(() => {
    if (headerBottom === null || headerTop === null) return undefined;
    const friends =
      showsFriendLine && friendsPill !== null && friendsRowTop !== null
        ? {
            left: friendsPill.x,
            right: friendsPill.x + friendsPill.width,
            top: headerTop + friendsRowTop + friendsPill.y,
            bottom: headerTop + friendsRowTop + friendsPill.y + friendsPill.height,
          }
        : null;
    return homeSkyBodyCentre({
      viewWidth,
      isRightToLeft: getWritingDirection() === 'rtl',
      headerBottom,
      friends,
      // The moon is never cut by the ground (D165): the horizon of the garden at rest.
      horizonY:
        homeRoomBottom === null
          ? undefined
          : homeHorizonY(
              { width: viewWidth, height: viewHeight },
              { top: headerBottom, bottom: homeRoomBottom },
              framing,
            ),
    });
  }, [
    headerBottom,
    headerTop,
    showsFriendLine,
    friendsPill,
    friendsRowTop,
    viewWidth,
    viewHeight,
    homeRoomBottom,
    framing,
  ]);
  // The lake lays the sun's own path under the sun the screen draws (D142): the same place, as a
  // share of the screen's width. None until the header is laid out, as the sun itself.
  const sunPlace =
    skyBodyCentre === undefined || !(viewWidth > 0) ? null : skyBodyCentre.x / viewWidth;
  // A sheet rising over the story's foot (the goal) ends the room higher (D150).
  const roomBottom = story?.roomBottom ?? panelTop;
  const room = useMemo<StageRoom | null>(
    () =>
      headerBottom === null || roomBottom === null
        ? null
        : { top: headerBottom, bottom: roomBottom },
    [headerBottom, roomBottom],
  );
  const beforeGrow = dropHome.beforeGrow;
  // Contemplated, the island takes the screen under its safe area, over the signature (« l'île
  // entière », point 6). Until the signature is first laid out, the panel's top stands for it: it
  // is higher, so the island is never too large.
  const [signatureTop, setSignatureTop] = useState<number | null>(null);
  const contemplateRoom = useMemo<StageRoom | null>(() => {
    const bottom = signatureTop ?? panelTop;
    return bottom === null ? null : { top: insets.top, bottom };
  }, [signatureTop, panelTop, insets.top]);
  const tellsStory = story !== undefined;
  const storyAnchors = story?.onAnchors;
  const storyLands = story?.landsLaunch;
  // VoiceOver's focus goes to the title once the entrance is gone (D149): the mist and the name
  // were hidden and silent, the title is where the screen starts.
  const titleRef = useRef<HostInstance>(null);
  const focusTitle = useCallback(() => {
    if (titleRef.current !== null)
      AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
  }, []);
  // The flat ground stays under the 3D garden (D159), unless the iOS check was launched for the
  // hair's guard, to photograph what the GL draws alone (`-screenCheckHairGuard`, D164): null in
  // every other build.
  const keepsFlatGround = screenCheckLaunch?.hairGuard !== true;
  const living = useMemo<LivingGarden>(
    () => ({
      keepsFlatGround,
      sky,
      life,
      onGrow,
      onGlideChange,
      onControlsReady,
      room,
      framing,
      beforeGrow,
      // The story's own gestures are around the garden: it is not held nor contemplated (D150).
      hold: tellsStory ? undefined : hold,
      contemplateAction: tellsStory ? undefined : contemplateAction,
      contemplateRoom,
      pull: tellsStory ? undefined : pull,
      plan,
      growthRing,
      growthRingPlace,
      waterMood,
      ground,
      sunPlace,
      tellsStory,
      onAnchors: storyAnchors,
      skyBody: skyBodyCentre ?? null,
      focusTitle,
      // The first day lands the entrance on its first moment, which is this very garden on the
      // story's dawn (D150): only while that moment is shown.
      landsLaunch: storyLands ?? true,
    }),
    [
      keepsFlatGround,
      tellsStory,
      storyLands,
      storyAnchors,
      sky,
      life,
      onGrow,
      onGlideChange,
      onControlsReady,
      room,
      framing,
      beforeGrow,
      hold,
      contemplateAction,
      contemplateRoom,
      pull,
      plan,
      growthRing,
      growthRingPlace,
      waterMood,
      ground,
      sunPlace,
      skyBodyCentre,
      focusTitle,
    ],
  );
  // The passages to the reader and to the listening (maquette-wow toReader, toListen).
  const passage = useHomePassage(isFocused);
  const { readAndWater } = actions;
  const openReader = useCallback(() => readAndWater('shared'), [readAndWater]);
  // A friend's garden: the home garden turns a quarter in a wave of light first (maquette-wow
  // toFriend); back on the home screen, it is as it was.
  const { openFriend: showFriend } = actions;
  const openFriend = useCallback(
    (userId: string) => {
      const garden = controls.current;
      if (garden === null) showFriend(userId);
      else garden.passToFriend(() => showFriend(userId));
    },
    [showFriend],
  );
  useEffect(() => {
    if (isFocused) controls.current?.comeBackFromFriend();
  }, [isFocused]);
  const { chrome: shownChrome, aside } = contemplation;
  // The home's own words wait for the end of the launch (D140, second round): while the
  // enluminated page is there, nothing of the top or of the foot shows through its water.
  const launchWords = useLaunchWords();
  const topStyle = useAnimatedStyle(() => ({
    opacity: (1 - away.get()) * shownChrome.get() * launchWords.get(),
    transform: [
      {
        translateY: -HOME_MOTION.topShift * away.get() - CONTEMPLATE_MOTION.topShift * aside.get(),
      },
    ],
  }));
  const veilStyle = useAnimatedStyle(() => ({ opacity: shownChrome.get() * launchWords.get() }));
  // While the camera is close on the garden, the island can pass under the day's words: a second
  // veil comes over the foot veil with the header's own timing, and leaves with it (D128).
  const closeVeilStyle = useAnimatedStyle(() => ({
    opacity: away.get() * shownChrome.get() * launchWords.get(),
  }));
  // Pulled down, the contemplated garden follows the finger and shrinks a little (rendu 4.17).
  const gardenStyle = useAnimatedStyle(() => {
    const { shrinkTo, shrinkOver } = CONTEMPLATE_MOTION.pull;
    const share = Math.min(pulled.get() / shrinkOver, 1);
    return {
      transform: [{ translateY: pulled.get() }, { scale: 1 - (1 - shrinkTo) * share }],
    };
  });
  const dockStyle = useAnimatedStyle(() => ({
    opacity: shownChrome.get() * launchWords.get(),
    transform: [{ translateY: CONTEMPLATE_MOTION.bottomShift * aside.get() }],
  }));
  // The line above the title (v3): the drought, the real sun near sunrise and sunset, or the date.
  const homeLine = homeLineOf(
    {
      layout: model.layout,
      daysWithoutReading: model.drought?.daysWithoutReading ?? null,
      isYoungGarden: isYoungDrought(model),
    },
    sunNotice,
  );
  const line = homeLineText(homeLine, t);
  // The signature's ink is read on the foot of the sky, where it sits (`signatureInkOf`): the page,
  // when a dark day sky melts into it (D106).
  const skyBottom = mixHex(sky.low, sky.mid, 0.25);
  const signatureInk = signatureInkOf(chrome.pageFoot ?? skyBottom, {
    dark: colorValuesFor('light').heading,
    light: colorValuesFor('dark').heading,
  });
  const hizbShown = model.hizb.inProgress ?? model.hizb.completed;
  const when = contemplation.isOn
    ? t('contemplate.when', {
        hizb: hizbShown,
        date: formatInlineDate(today, i18n.language),
        time: formatClockTime(skyClock(), i18n.language),
      })
    : '';
  const chromeTouches = contemplation.isOn ? 'none' : 'box-none';
  // « Appuie longuement… », once (rendu 4.12): not on day one, which has its own words.
  // One layer at a time (D114, D115): it waits for the garden's moment, for a count that waits
  // for its drop, and for the words on glass (« La première eau de ton jardin »…), which sit where
  // it sits. Without this it rose during « La première eau », 1.2 s after the return.
  // Nor behind the account flow, which lies over the garden on its veil (D117, D118): a tip that
  // rose there was used up unseen.
  const isAccountFlowOpen = useAccountFlowRequest().entry !== null;
  const isCalm =
    !isGliding &&
    !isAccountFlowOpen &&
    words.length === 0 &&
    pages.shown.today >= model.today.pagesRead &&
    (pages.shown.growing ?? 0) >= (model.growingPages?.read ?? 0);
  const tip = useContemplateTip(
    isFocused &&
      model.layout === 'growing' &&
      !isFirstDay(model) &&
      headerBottom !== null &&
      isCalm,
    contemplateTipStorage,
  );
  const { retire: retireTip } = tip;
  useEffect(() => {
    if (contemplation.isOn) retireTip();
  }, [contemplation.isOn, retireTip]);
  // The iOS check photographs the screen when the screen says it is calm, not after a wait
  // (D117): laid out, what was seen once known, no moment, no drop, no word on glass, no tip due
  // or shown, the count caught up. Nothing is kept in any other build (`publishHandle`).
  const isAtRest =
    (story === undefined ? isCalm : story.isAtRest) &&
    firsts.seen !== null &&
    headerBottom !== null &&
    panelTop !== null &&
    dropHome.drop === null &&
    !tip.isShown &&
    !tip.isDue &&
    !contemplation.isOn &&
    passage.passage === null;
  const atRest = useRef(false);
  useEffect(() => {
    atRest.current = isAtRest;
  }, [isAtRest]);
  useEffect(() => publishHandle('home-rest', () => atRest.current), []);
  const gardenShare = useGardenShare({ displayName: selfName });
  const { share: shareGarden } = gardenShare;
  const onShare = useCallback(
    () =>
      shareGarden({
        garden,
        // D163: while its pictures are coming, the thumbnails of its level, not an empty garden.
        art:
          gardenArt === undefined || gardenArt.art === null
            ? undefined
            : (gardenArt.pictureArt ?? gardenArt.art),
        tint: gardenArt === undefined || gardenArt.art === null ? null : (gardenArt.tint ?? null),
        sky,
        hizb: hizbShown,
      }),
    [shareGarden, garden, gardenArt, sky, hizbShown],
  );

  return (
    <View style={styles.screen} testID="home">
      {/* A day sky in Dark Mode melts into the page over its last 150 points (D106). */}
      <SkyGradient
        top={sky.top}
        mid={sky.mid}
        low={sky.low}
        bottom={skyBottom}
        fadeInto={chrome.pageFoot ?? undefined}
        testID="home-sky"
      />
      <Animated.View style={[StyleSheet.absoluteFill, gardenStyle]} testID="home-garden-layer">
        {gardenArt?.art === null ? (
          // D162: the garden of the person's level is not on the device yet, or cannot come.
          <View style={styles.gardenWaiting}>
            <AppearanceScope appearance={appearance}>
              <GardenWaiting
                state={gardenArt.status}
                onRetry={gardenArt.retry}
                testID="home-garden-waiting"
              />
            </AppearanceScope>
          </View>
        ) : (
          <GardenView3D
            state={garden}
            playsGrowth
            isActive={isFocused}
            living={living}
            art={gardenArt?.art}
            tint={gardenArt?.tint ?? null}
            still={
              gardenArt?.hasPictures === false ? (
                <AppearanceScope appearance={appearance}>
                  <GardenWaiting state="loading" testID="home-garden-still" />
                </AppearanceScope>
              ) : undefined
            }
            label={sceneLabel}
            hintPlacement="none"
            testID="home-garden-3d"
          />
        )}
      </Animated.View>
      {/* The sun and the moon in the sky, beside or under the friend line (audit A à Z). Until
          the header is laid out, none: they never show where they would not stay. Over the
          garden's layer (D165): their halo lies on the haze of the horizon, never cut by the
          ground; they rise above it (`homeSkyBodyCentre`), so they never stand on the island. */}
      {skyBodyCentre === undefined ? null : (
        <SkyLights sky={sky} centre={skyBodyCentre} testID="home-sky-lights" />
      )}
      <HoldRing ring={ring} />
      <AppearanceScope appearance={appearance}>
        <Animated.View style={[styles.veil, veilStyle]} pointerEvents="none">
          <ScrollEdgeVeil
            appearance={appearance}
            opacity={chrome.headerVeil}
            tone={chrome.headerVeilTone}
            style={styles.fill}
          />
        </Animated.View>
        {/* Under « Aujourd’hui » and the buttons, which lie on the sky without glass: only as
            thick as the sky of the hour needs (status-bars.md › Best practices, the scroll edge). */}
        {panelTop === null ? null : (
          <Animated.View
            style={[styles.footVeil, { top: panelTop - FOOT_VEIL_FADE }, veilStyle]}
            pointerEvents="none"
          >
            <ScrollEdgeVeil
              appearance={appearance}
              opacity={chrome.footVeil}
              edge="bottom"
              tone={chrome.footVeilTone}
              style={styles.fill}
            />
          </Animated.View>
        )}
        {panelTop === null ? null : (
          <Animated.View
            style={[styles.footVeil, { top: panelTop - FOOT_VEIL_FADE }, closeVeilStyle]}
            pointerEvents="none"
            testID="home-foot-veil-close"
          >
            <ScrollEdgeVeil
              appearance={appearance}
              opacity={chrome.footVeilClose}
              edge="bottom"
              tone={chrome.footVeilTone}
              style={styles.fill}
            />
          </Animated.View>
        )}
        <SafeAreaView
          edges={['top', 'bottom', 'left', 'right']}
          style={StyleSheet.absoluteFill}
          pointerEvents={chromeTouches}
          onTouchStart={() => controls.current?.interrupt()}
          testID="home-overlay"
        >
          <Animated.View
            style={[styles.top, topStyle]}
            pointerEvents="box-none"
            onLayout={onHeaderLayout}
            testID="home-top"
          >
            {story === undefined ? (
              <HomeHeader
                titleRef={titleRef}
                today={today}
                line={line}
                isDroughtLine={homeLine.kind === 'drought'}
                streak={title.streak}
                title={title.title}
                subtitle={title.subtitle}
                glass={{ appearance, veil: chrome.chipVeil }}
                isMotionReduced={isMotionReduced}
                datePreview={datePreview}
              />
            ) : (
              <HomeHeader
                titleRef={titleRef}
                today={today}
                streak={null}
                title={story.header.title ?? undefined}
                subtitle={story.header.subtitle}
                glass={{ appearance, veil: chrome.chipVeil }}
                isMotionReduced={isMotionReduced}
                story={{ line: story.header.line, trailing: story.header.trailing }}
              />
            )}
            {story === undefined ? (
              <View style={styles.friends} pointerEvents="box-none" onLayout={onFriendsRowLayout}>
                <FriendsChip
                  neighbours={neighbours}
                  onOpenFriend={openFriend}
                  glass={{ appearance, veil: chrome.chipVeil }}
                  onLayout={setFriendsPill}
                />
              </View>
            ) : null}
          </Animated.View>
          {dropWord !== null && headerBottom !== null ? (
            <Animated.View
              key={dropWord.id}
              entering={FadeIn.duration(DROP_HOME_MOTION.wordFadeMs)}
              exiting={FadeOut.duration(DROP_HOME_MOTION.wordFadeMs)}
              style={[styles.dropWord, { top: headerBottom + spacing.sm }]}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="home-drop-word"
            >
              <GlassSurface appearance={appearance} shape="capsule" veil={chrome.chipVeil}>
                <View style={styles.dropWordInside}>
                  <Icon
                    symbol={HOME_SYMBOLS.drop}
                    textStyle="subhead"
                    color={dropWord.kind === 'firstGoal' ? 'goldInk' : 'water'}
                  />
                  <AppText variant="subhead" emphasized color="heading">
                    {dropWord.text}
                  </AppText>
                </View>
              </GlassSurface>
            </Animated.View>
          ) : null}
          {tip.isShown && headerBottom !== null ? (
            <ContemplateTip
              top={headerBottom + spacing.sm}
              appearance={appearance}
              veil={chrome.chipVeil}
              isMotionReduced={isMotionReduced}
              onDismiss={retireTip}
            />
          ) : null}
          {/* The garden shows through here: only the callout is pinned over it. The first day's
              story may ask for a touch on it (D150); VoiceOver has the same act in the foot. */}
          {(story?.onGardenTouch ?? null) === null ? (
            <View style={styles.room} pointerEvents="none" />
          ) : (
            <Pressable
              style={styles.room}
              onPress={story?.onGardenTouch ?? undefined}
              accessible={false}
              importantForAccessibility="no"
              testID="home-story-garden"
            />
          )}
          {story !== undefined ? (
            <Animated.View style={dockStyle} onLayout={onPanelLayout} testID="home-story-foot">
              {story.foot}
            </Animated.View>
          ) : (
            <AnimatedScrollView
              style={[styles.panelScroll, dockStyle]}
              onLayout={onPanelLayout}
              testID="home-dock"
              contentContainerStyle={styles.panelContent}
              bounces={false}
              showsVerticalScrollIndicator={false}
            >
              <GardenPanel
                model={model}
                appearance={appearance}
                veil={chrome.panelVeil}
                pagesShown={pages.shown.today}
                onRead={(button) =>
                  passage.start('read', button, { afterPassage: openReader, plain: readAndWater })
                }
                // « Reconnaître » is the rosette of the tab bar now (D89): no button here.
              />
            </AnimatedScrollView>
          )}
        </SafeAreaView>
        {dropHome.drop !== null ? (
          <DropOverlay
            dropId={dropHome.drop.id}
            from={dropHome.drop.from}
            to={dropHome.drop.to}
            timings={dropHome.drop.timings}
            size="garden"
            testID="home-drop"
          />
        ) : null}
        <ContemplateLayer
          isOn={contemplation.isOn}
          name={selfName}
          when={when}
          ink={signatureInk}
          inkAppearance={signatureInk === colorValuesFor('light').heading ? 'light' : 'dark'}
          isMotionReduced={isMotionReduced}
          onLeave={contemplation.leave}
          onShare={onShare}
          isSharing={gardenShare.isBusy}
          onSignatureTop={setSignatureTop}
        />
        {gardenShare.host}
        {story?.overlay ?? null}
        {passage.passage !== null ? (
          <PassageOverlay
            passage={passage.passage}
            progress={passage.progress}
            appearance={appearance}
            onInterrupt={passage.interrupt}
          />
        ) : null}
      </AppearanceScope>
    </View>
  );
}

const AnimatedScrollView = Animated.createAnimatedComponent(ScrollView);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
  // D162: the waiting garden in the middle of the room the garden has.
  gardenWaiting: { flex: 1, justifyContent: 'center' },
  veil: { position: 'absolute', top: 0, start: 0, end: 0, height: layout.homeHeaderVeil },
  top: { rowGap: spacing.md },
  friends: { paddingHorizontal: layout.screenMargin },
  room: { flex: 1, minHeight: spacing.none },
  panelScroll: { flexGrow: 0, flexShrink: 1 },
  panelContent: { paddingVertical: PANEL_INSET },
  footVeil: { position: 'absolute', bottom: 0, start: 0, end: 0 },
  // The word of the drop, centred under the title (the mockup's `.toast`).
  dropWord: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
  dropWordInside: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: pieceSizes.streakPill,
    paddingHorizontal: spacing.md,
  },
});
