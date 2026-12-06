import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import type { MushafPage } from '@/domain/quran';
import {
  SwipePager,
  getWritingDirection,
  type StorySkyName,
  useAppearance,
  useReducedMotion,
  useSafeInsets,
  useStatusBarStyle,
  voiceStoryLayout as L,
  type PagerDrive,
} from '@/ui';

import { STORY_MOTION } from './config';
import { MemorialGarden, MemorialPage } from './pages/memorial-page';
import { ReadsArabicPage } from './pages/phonetics-page';
import { GoalPage, RemindersPage, SetupPage } from './pages/settings-pages';
import { PageCopy, sceneLabelKey } from './pages/page-copy';
import type { GardenBox, PageProps } from './pages/page-props';
import { pageSlide, pinnedPosition } from './paging';
import { previewStageOf } from './preview-stage';
import { buildRecitation, pageLines, recitedLines, type Recitation } from './recitation';
import {
  EarthPlan,
  FirstDropFall,
  FirstNight,
  ImpactLight,
  InkLine,
  holdsFirstDropPieces,
} from './stage/first-drop-layers';
import { FriendsDemo } from './stage/friends-demo';
import { GardenStage, othersMayLinger, StageCaptions } from './stage/garden-stage';
import { WaitingDrop } from './stage/waiting-drop';
import { MushafDemo } from './stage/mushaf-demo';
import { RecitedVerse } from './stage/recited-line';
import { RecognitionDemo } from './stage/recognition-demo';
import { isNear, type StageProps } from './stage/stage-props';
import { StageSky } from './stage/stage-sky';
import { RELEASE_AFTER_MS, useLingering } from './stage/steady-layers';
import { StoryParticles } from './stage/story-particles';
import {
  firstDropLayout,
  recognitionPageLayout,
  settingsPageLayout,
  stageLayout,
  voicePageLayout,
  type FirstDropLayout,
  type RecognitionPageLayout,
  type StageLayout,
  type VoicePageLayout,
} from './stage-layout';
import { StoryOverlay } from './story-overlay';
import type { VerseLines } from './story-clock';
import { storyMarks } from './story-math';
import { SKY_MOTION, daySkyPlaces, isSkyTopDark, skiesOf, skyIndexIn } from './story-skies';
import { storyStops } from './story-track';
import { useFirstDrop, type FirstDrop } from './use-first-drop';
import { useRunStageEngine, useStageEngine, type StageEngine } from './use-stage-engine';
import { useStoryClock, type StoryClock } from './use-story-clock';
import type { OnboardingActions, OnboardingModel } from './use-onboarding';

export interface OnboardingScreenProps {
  readonly model: OnboardingModel;
  readonly actions: OnboardingActions;
  /** Page 1 of the mushaf (Al-Fatiha), once loaded: the verse and the voice page read it. */
  readonly fatiha: MushafPage | null;
  /** The iOS check's automatic swipe; never given in a build a person uses. */
  readonly renderDriver?: (drive: PagerDrive) => ReactNode;
  readonly onTouchStart?: () => void;
}

/** Until the words of the voice and recognition pages are measured: about three lines and a title. */
const COPY_ESTIMATE = 150;
/** Until the card of the passage is measured: its head and two lines of the verse. */
const CARD_ESTIMATE = 160;
/**
 * The room « Touche ton jardin : une page suffit. » takes under page 3's words (page-copy.tsx,
 * `TouchHint`: its line over the indicator), with the hint's gap above it.
 */
const TOUCH_HINT_ROOM = L.hintHeight + L.hintAboveIndicator - L.copyAboveIndicator + L.hintGap;
/** Al-Fatiha's lines on page 1 of the mushaf, until the page is loaded. */
const FATIHA_LINES = 7;

/**
 * The first launch in ten pages (award review v3, approved by the owner on 28 November 2026): the
 * story of the "voix" direction's sixteen pages is the stage, and the ten pages one turns walk
 * through it (story-track.ts), so a turn of the page grows the walls then opens the gates.
 *
 * The first launch in the "voix" direction the owner chose (docs/design/premier-lancement-voix/
 * index.html), its pages turned sideways (owner, 27 November 2026; maquette-wow MOTION-SPEC.md
 * §4): the finger moves from right to left (left to right in Arabic), the page follows it 1:1, the
 * flick's speed picks the page, and a page can be caught while it settles. The words and each
 * page's demonstration slide with the page; the world (the sky, the garden, the voice's thread)
 * stays. Under the finger the world only hints (its layers part, the camera turns a little, the
 * sky changes); what the garden becomes is played on a clock once the page is chosen, at its own
 * pace whatever the speed of the swipe (owner, 28 November 2026; story-clock.ts): the garden
 * grows, dries and revives, Al-Fatiha lights word by word; then the voice page, the recognition
 * story, friends, the goal and the reminders, and "Créer mon jardin". Going back plays it
 * backwards, and a new swipe takes the scene from where it is. No skip and no next button
 * (owner's decision). With "reduce motion", crossfades only.
 *
 * The first page opens on the first drop (first-drop.ts, D61): the launch's water is its night,
 * the basmala is written on it in gold ink, a drop falls, and the dawn rises on the bare earth.
 * And each page of the garden's story has its own sky, like a day (story-skies.ts).
 *
 * This component composes: the pages are data (pages.ts), the arithmetic is story-math.ts, the
 * choreography's values are config.ts, the sizes and colours are src/ui's.
 */
export function OnboardingScreen({
  model,
  actions,
  fatiha,
  renderDriver,
  onTouchStart,
}: OnboardingScreenProps) {
  const { t } = useTranslation('onboarding');
  const insets = useSafeInsets();
  const reducedMotion = useReducedMotion();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const engine = useStageEngine(reducedMotion);
  const followY = useSharedValue(0);
  useLetPicturesGo();
  const { pages, pageIndex, story } = model;
  // The stage plays its story (sixteen pages, or the short track of the four pages, D113); the
  // pages one turns walk through it (v3).
  const marks = useMemo(() => storyMarks(story), [story]);
  const stops = useMemo(() => storyStops(pages), [pages]);
  // Under the finger the touched page stands at its revived place (use-story-clock.ts).
  const linkStops = useMemo(() => storyStops(pages.map((page) => page.revived ?? page)), [pages]);
  const verseStops = useMemo(() => pages.map((page) => page.verseAt ?? page.storyAt), [pages]);
  const skyPlaces = useMemo(() => daySkyPlaces(pages), [pages]);
  const skies = useMemo(() => skiesOf(skyPlaces), [skyPlaces]);
  // A touch skips the moment the scene plays, on the short track only (D113).
  const skips = useSharedValue(0);
  // How visible the drop of page 3 is: the line « Touche ton jardin » follows it (D113).
  const dropShown = useSharedValue(0);
  const storyIndex = Math.round(stops[pageIndex] ?? 0);
  const recitation = useMemo(() => (fatiha === null ? null : buildRecitation(fatiha)), [fatiha]);
  // The tallest words set where the story's words stand, measured (D122): on a short screen the
  // garden gives way to them.
  const [storyWords, setStoryWords] = useState<Readonly<Record<number, number>>>({});
  const wordsHeight = Math.max(0, ...Object.values(storyWords));
  const base = useMemo(
    () =>
      size === null
        ? null
        : stageLayout(
            { ...size, top: insets.top, bottom: insets.bottom },
            wordsHeight > 0 ? { wordsHeight } : {},
          ),
    [size, insets.top, insets.bottom, wordsHeight],
  );
  // Light status bar text over the dusk of the voice and listening pages, and over a sky of the
  // day whose top is dark (the night and the dawn of the first page); the phone's elsewhere (in
  // Dark Mode every sky takes its night values, and the phone's text is light already). Through
  // the stack's own option: the StatusBar component had no effect on iOS (audit of 27 November
  // 2026, I3).
  const appearance = useAppearance();
  const daySky = pageIndex < skyPlaces.length ? skies[skyIndexIn(pageIndex, skyPlaces)] : undefined;
  const isUnderDarkTop =
    (pages[pageIndex]?.sky.dusk ?? 0) > 0.5 ||
    (appearance === 'light' && daySky !== undefined && isSkyTopDark(daySky, appearance));
  useStatusBarStyle('onboarding', isUnderDarkTop ? 'light' : null);
  // The voice and recognition pages stack their pieces from their measured words up (no overlap).
  const [measured, setMeasured] = useState<{
    voice?: number;
    recognition?: number;
    card?: number;
    goal?: number;
    reminders?: number;
    setup?: number;
  }>({});
  const onPanelHeight = useCallback((kind: 'goal' | 'reminders' | 'setup', height: number) => {
    setMeasured((now) => (now[kind] === height ? now : { ...now, [kind]: height }));
  }, []);
  // The settings panels, once measured, stay above the indicator (the garden above them shrinks);
  // the last page's sheet of glass sits at the bottom, its garden above it (D98).
  const layout = useMemo(() => {
    if (base === null) return null;
    const goal =
      measured.setup !== undefined
        ? settingsPageLayout(base, { kind: 'setup', panelHeight: measured.setup })
        : measured.goal === undefined
          ? null
          : settingsPageLayout(base, { kind: 'goal', panelHeight: measured.goal });
    const reminders =
      measured.reminders === undefined
        ? null
        : settingsPageLayout(base, { kind: 'reminders', panelHeight: measured.reminders });
    return {
      ...base,
      goalTop: goal?.top ?? base.goalTop,
      goalScale: goal?.scale ?? base.goalScale,
      previewLift: goal?.lift ?? base.previewLift,
      remindersTop: reminders?.top ?? base.remindersTop,
      remindersScale: reminders?.scale ?? base.remindersScale,
    };
  }, [base, measured.goal, measured.reminders, measured.setup]);
  const onCopyHeight = useCallback(
    (index: number, height: number) => {
      const page = pages[index];
      const kind = page?.kind;
      if (kind === 'story') {
        // Page 3's words keep the room of « Touche ton jardin » under them (D113).
        const words = Math.ceil(height + (page?.revived === undefined ? 0 : TOUCH_HINT_ROOM));
        setStoryWords((now) => (now[index] === words ? now : { ...now, [index]: words }));
        return;
      }
      if (kind !== 'voice' && kind !== 'recognition') return;
      setMeasured((now) => (now[kind] === height ? now : { ...now, [kind]: height }));
    },
    [pages],
  );
  const onCardHeight = useCallback((height: number) => {
    setMeasured((now) => (now.card === height ? now : { ...now, card: height }));
  }, []);
  const voice = useMemo(
    () =>
      layout === null
        ? null
        : voicePageLayout(layout, {
            lineCount: fatiha === null ? FATIHA_LINES : pageLines(fatiha).length,
            copyHeight: measured.voice ?? COPY_ESTIMATE,
          }),
    [layout, fatiha, measured.voice],
  );
  const recognition = useMemo(
    () =>
      layout === null
        ? null
        : recognitionPageLayout(layout, {
            copyHeight: measured.recognition ?? COPY_ESTIMATE,
            cardHeight: measured.card ?? CARD_ESTIMATE,
          }),
    [layout, measured.recognition, measured.card],
  );
  // The room of the garden of « Lire pour un défunt », measured by its page (D81).
  const [memorialBox, setMemorialBox] = useState<GardenBox | null>(null);
  const onMemorialGarden = useCallback((box: GardenBox) => {
    setMemorialBox((now) =>
      now !== null &&
      now.x === box.x &&
      now.y === box.y &&
      now.width === box.width &&
      now.height === box.height
        ? now
        : box,
    );
  }, []);
  const memorialIndex = pages.findIndex((page) => page.kind === 'memorial');
  // The first drop: decided on the page the introduction opens on, once.
  const [initialPage] = useState(pageIndex);
  const dropPlace = useMemo(() => (layout === null ? null : firstDropLayout(layout)), [layout]);
  const firstDrop = useFirstDrop({
    initialPage,
    pageIndex,
    fall: dropPlace?.fall ?? null,
    reducedMotion,
  });
  const touched = () => {
    // Any touch resolves the first drop into its dawn (apple-design skill › Interruptibility).
    firstDrop.onTouch();
    // On the four pages, any touch skips the moment the scene plays: nothing blocks (D113;
    // motion.md › Let people cancel motion).
    if (!marks.hasFeatures) skips.set(skips.get() + 1);
    onTouchStart?.();
  };
  const shown = pages[pageIndex];
  if (shown === undefined) {
    throw new RangeError(`There is no page ${pageIndex} in a flow of ${pages.length} pages.`);
  }
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (size === null || size.width !== width || size.height !== height) setSize({ width, height });
  };
  const sceneLabel = (index: number) => {
    const page = pages[index];
    if (page === undefined) return '';
    const { key, values } = sceneLabelKey(page);
    return t(key, { ...values, hizb: values?.hizb ?? model.plan.hizbAfter30Days });
  };
  return (
    <View style={styles.screen} onLayout={onLayout} testID="onboarding">
      {layout === null || voice === null || recognition === null || dropPlace === null ? null : (
        <SwipePager
          pageCount={pages.length}
          page={pageIndex}
          onPageChange={actions.showPage}
          axis="horizontal"
          // With "reduce motion" the words do not slide: each page's fade out, the next one's in.
          pageMotion={reducedMotion ? 'still' : 'slide'}
          release="projected"
          settleSpring={STORY_MOTION.pagingSettle}
          testID="onboarding-pager"
          onTouchStart={touched}
          renderDriver={renderDriver}
          renderBackground={(position, target) => (
            <Stage
              pagerPosition={position}
              pagerTarget={target}
              pagerPage={pageIndex}
              stops={stops}
              linkStops={linkStops}
              verseStops={verseStops}
              skips={skips}
              skyPlaces={skyPlaces}
              skies={skies}
              dropShown={dropShown}
              engine={engine}
              layout={layout}
              pages={story}
              marks={marks}
              pageIndex={storyIndex}
              reducedMotion={reducedMotion}
              fatiha={fatiha}
              recitation={recitation}
              followY={followY}
              model={model}
              voice={voice}
              recognition={recognition}
              onCardHeight={onCardHeight}
              firstDrop={firstDrop}
              dropPlace={dropPlace}
            />
          )}
          renderPage={(index, position) => (
            <Page
              index={index}
              position={position}
              layout={layout}
              engine={engine}
              firstDrop={firstDrop}
              reducedMotion={reducedMotion}
              sceneLabel={sceneLabel(index)}
              model={model}
              actions={actions}
              daySkyPages={skyPlaces.length}
              dropShown={dropShown}
              onPanelHeight={onPanelHeight}
              onMemorialGarden={onMemorialGarden}
              voice={voice}
              recognition={recognition}
              onCopyHeight={onCopyHeight}
            />
          )}
          renderOverlay={(position) => (
            <>
              {memorialIndex < 0 ? null : (
                <MemorialGarden
                  position={position}
                  index={memorialIndex}
                  pageIndex={pageIndex}
                  box={memorialBox}
                  layout={layout}
                  reducedMotion={reducedMotion}
                />
              )}
              <StoryOverlay
                pages={pages}
                pageIndex={pageIndex}
                position={position}
                stops={linkStops}
                marks={marks}
                skyPlaces={skyPlaces}
                skies={skies}
                layout={layout}
                isReplay={model.isReplay}
                firstDrop={firstDrop}
                showPage={actions.showPage}
              />
            </>
          )}
        />
      )}
    </View>
  );
}

/**
 * Everything behind the pages, which stays in place. It keeps the two places of the stage
 * (story-clock.ts): where the pages are under the finger, and what the scene has become, which
 * walks on its own clock to the place of the page chosen (`storyStops`).
 */
function Stage({
  pagerPosition,
  pagerTarget,
  pagerPage,
  stops,
  linkStops,
  verseStops,
  skyPlaces,
  ...props
}: Omit<StoryStageProps, 'position' | 'linked' | 'pager' | 'veil' | 'clock' | 'sky'> & {
  pagerPosition: SharedValue<number>;
  pagerTarget: SharedValue<number>;
  /** The page of the flow shown: the scene opens there. */
  pagerPage: number;
  stops: readonly number[];
  linkStops: readonly number[];
  verseStops: readonly number[];
  /** The places among the skies of the pages under a sky of the day (story-skies.ts). */
  skyPlaces: readonly number[];
}) {
  const lines: VerseLines = useMemo(
    () =>
      props.fatiha === null
        ? []
        : recitedLines(props.fatiha).map((line) => [line.start, line.words.length] as const),
    [props.fatiha],
  );
  const clock = useStoryClock({
    pagerPosition,
    pagerTarget,
    page: pagerPage,
    stops,
    linkStops,
    verseStops,
    skips: props.skips,
    // With Reduce Motion, the four pages fade to each state (D113); the eleven walk as before.
    jumps: props.reducedMotion && !props.marks.hasFeatures,
    marks: props.marks,
    lines,
    // The words of Al-Fatiha on its lines (the demonstration's own list also counts its reread).
    words: lines.reduce((count, line) => count + line[1], 0),
  });
  // The sky of the page chosen, reached on a clock (story-skies.ts): never under the finger.
  const sky = useSharedValue(skyIndexIn(pagerPage, skyPlaces));
  const skyFadeMs = props.reducedMotion ? SKY_MOTION.reducedFadeMs : SKY_MOTION.fadeMs;
  useAnimatedReaction(
    () => skyIndexIn(pagerTarget.get(), skyPlaces),
    (now, before) => {
      if (before === null || now === before) return;
      sky.set(withTiming(now, { duration: skyFadeMs, easing: Easing.bezier(...SKY_MOTION.curve) }));
    },
  );
  // The water comes back on the page (D113): its sky warms, on the same clock, without a page
  // turned.
  useEffect(() => {
    const now = skyIndexIn(pagerTarget.get(), skyPlaces);
    if (Math.abs(sky.get() - now) < 0.001) return;
    sky.set(withTiming(now, { duration: skyFadeMs, easing: Easing.bezier(...SKY_MOTION.curve) }));
  }, [skyPlaces, sky, pagerTarget, skyFadeMs]);
  return (
    <StoryStage
      {...props}
      sky={sky}
      position={clock.scene}
      linked={clock.linked}
      pager={pagerPosition}
      veil={clock.veil}
      clock={clock}
    />
  );
}

type StoryStageProps = StageProps & {
  clock: StoryClock;
  /** Counts the touches that skip the moment playing (D113). */
  skips: SharedValue<number>;
  /** The skies the places count in (story-skies.ts, `skiesOf`). */
  skies: readonly StorySkyName[];
  /** How visible the drop of page 3 is (D113). */
  dropShown: SharedValue<number>;
  fatiha: MushafPage | null;
  recitation: Recitation | null;
  followY: SharedValue<number>;
  model: OnboardingModel;
  voice: VoicePageLayout;
  recognition: RecognitionPageLayout;
  onCardHeight: (height: number) => void;
  firstDrop: FirstDrop;
  dropPlace: FirstDropLayout;
  /** The place among the skies of the pages, walked on a clock. */
  sky: SharedValue<number>;
};

/** The story's pages around which the first page's own pieces stay mounted (pages 1 and 2). */
const FIRST_PAGE_REACH = 2;

/** The stage at its place in the story. */
function StoryStage({
  clock,
  fatiha,
  recitation,
  followY,
  model,
  voice,
  recognition,
  onCardHeight,
  firstDrop,
  dropPlace,
  sky,
  skips,
  skies,
  dropShown,
  ...stage
}: StoryStageProps) {
  const voices = useMemo(() => stage.pages.map((page) => page.voice), [stage.pages]);
  useRunStageEngine(stage.engine, {
    position: stage.position,
    linked: stage.linked,
    sceneSpeed: clock.speed,
    target: clock.target,
    voices,
    marks: stage.marks,
    recitation,
    reducedMotion: stage.reducedMotion,
  });
  const { marks, pageIndex } = stage;
  const { revivingPage } = model;
  // The night, the drop, the ring and the mirage live for the moment only; the basmala and the
  // plan on the earth stay with the first page.
  const hasMoment = holdsFirstDropPieces(firstDrop);
  const isNearFirstPage = pageIndex <= FIRST_PAGE_REACH;
  // The friends' gardens (three pictures) stay a moment once their page is left: not torn down and
  // mounted again at each flick that passes them (D69).
  const gardens = useMemo(() => stage.pages.map((page) => page.garden), [stage.pages]);
  const isFriendsMounted = useLingering(
    isNear(pageIndex, marks.friends),
    RELEASE_AFTER_MS,
    othersMayLinger(gardens, clock.span, pageIndex, marks),
  );
  return (
    <>
      {/* The skies of the day change on a clock; the night of the voice pages under the finger. */}
      <StageSky {...stage} position={stage.linked} sky={sky} skies={skies} />
      {hasMoment ? <FirstNight drop={firstDrop} layout={stage.layout} /> : null}
      <GardenStage
        {...stage}
        span={clock.span}
        previewStage={previewStageOf(model.plan.hizbAfter30Days)}
        firstDrop={firstDrop}
        skips={skips}
        renderOnEarth={
          isNearFirstPage
            ? (scene) => (
                <>
                  <EarthPlan drop={firstDrop} box={stage.layout.garden} scene={scene} />
                  {hasMoment && !stage.reducedMotion ? (
                    <ImpactLight drop={firstDrop} box={stage.layout.garden} />
                  ) : null}
                </>
              )
            : undefined
        }
      />
      <StageCaptions {...stage} previewHizb={model.plan.hizbAfter30Days} />
      {revivingPage >= 0 && Math.abs(model.pageIndex - revivingPage) <= 1 ? (
        <WaitingDrop
          position={stage.position}
          pager={stage.pager}
          flowPage={revivingPage}
          dead={marks.dead}
          layout={stage.layout}
          isRevived={model.isRevived}
          isFalling={model.isDropFalling}
          shown={dropShown}
          reducedMotion={stage.reducedMotion}
        />
      ) : null}
      {isNear(pageIndex, marks.voice) ? (
        <PageSlide {...stage} page={marks.voice}>
          {(held) => (
            <MushafDemo
              {...stage}
              position={held}
              fatiha={fatiha}
              recitation={recitation}
              followY={followY}
              voice={voice}
            />
          )}
        </PageSlide>
      ) : null}
      <StoryParticles {...stage} />
      {pageIndex <= marks.voice ? (
        <RecitedVerse {...stage} fatiha={fatiha} verse={clock.verse} />
      ) : null}
      {isNear(pageIndex, marks.recognition) ? (
        <PageSlide {...stage} page={marks.recognition}>
          {(held) => (
            <RecognitionDemo
              {...stage}
              position={held}
              recognition={recognition}
              onCardHeight={onCardHeight}
            />
          )}
        </PageSlide>
      ) : null}
      {isNearFirstPage ? (
        <InkLine
          drop={firstDrop}
          place={dropPlace}
          layout={stage.layout}
          pager={stage.pager}
          reducedMotion={stage.reducedMotion}
        />
      ) : null}
      {hasMoment && !stage.reducedMotion ? (
        <FirstDropFall drop={firstDrop} place={dropPlace} />
      ) : null}
      {isFriendsMounted ? (
        <PageSlide {...stage} page={marks.friends}>
          {(held) => (
            <FriendsDemo
              {...stage}
              position={held}
              flowPage={model.pages.findIndex((page) => page.kind === 'friends')}
            />
          )}
        </PageSlide>
      ) : null}
    </>
  );
}

/**
 * A page's own demonstration (the mushaf, the recognition story, the friends) slides with its
 * page, by the whole width, and fades as `1 − 1.1 × distance` (MOTION-SPEC.md §4), under the
 * finger (`linked`); inside, it sees its page's position while it slides (`pinnedPosition`), so it
 * does not also move by itself.
 */
function PageSlide({
  linked,
  layout,
  reducedMotion,
  page,
  children,
}: Pick<StageProps, 'linked' | 'layout' | 'reducedMotion'> & {
  page: number;
  children: (held: SharedValue<number>) => ReactNode;
}) {
  const isRightToLeft = getWritingDirection() === 'rtl';
  const held = useDerivedValue(() => pinnedPosition(linked.get(), page));
  const style = useAnimatedStyle(() => {
    const look = pageSlide(linked.get(), page, layout.width, isRightToLeft, reducedMotion);
    return { opacity: look.opacity, transform: [{ translateX: look.translateX }] };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      {children(held)}
    </Animated.View>
  );
}

/** One page: its words over the stage, or the settings. */
function Page({
  index,
  engine,
  voice,
  recognition,
  onCopyHeight,
  ...props
}: Omit<PageProps, 'page' | 'introMs'> & {
  engine: StageEngine;
  layout: StageLayout;
  voice: VoicePageLayout;
  recognition: RecognitionPageLayout;
  onCopyHeight: (index: number, height: number) => void;
}) {
  const page = props.model.pages[index];
  if (page === undefined) return null;
  const pageProps: PageProps = { ...props, index, page, introMs: engine.introMs };
  switch (page.kind) {
    case 'setup':
      return <SetupPage {...pageProps} />;
    case 'goal':
      return <GoalPage {...pageProps} />;
    case 'reminders':
      return <RemindersPage {...pageProps} />;
    case 'phonetics':
      return <ReadsArabicPage {...pageProps} />;
    case 'memorial':
      return <MemorialPage {...pageProps} />;
    case 'voice':
      return <PageCopy {...pageProps} copyTop={voice.copyTop} onCopyHeight={onCopyHeight} />;
    case 'recognition':
      return <PageCopy {...pageProps} copyTop={recognition.copyTop} onCopyHeight={onCopyHeight} />;
    case 'friends':
      // Its words keep their place when the story's garden gives way (D122).
      return <PageCopy {...pageProps} copyTop={props.layout.usualCopyTop} />;
    default:
      return <PageCopy {...pageProps} onCopyHeight={onCopyHeight} />;
  }
}

/**
 * When the introduction goes, the pictures it decoded go with it (D66): expo-image keeps every
 * picture it decoded in its memory cache, with no limit of its own, until it is emptied. The
 * introduction shows some thirty (about 60 MB); the home screen then needs its own memory for its
 * 3D garden. Its own pictures, emptied too, are decoded again as they are shown.
 */
function useLetPicturesGo() {
  useEffect(
    () => () => {
      Image.clearMemoryCache().catch(() => undefined);
    },
    [],
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
