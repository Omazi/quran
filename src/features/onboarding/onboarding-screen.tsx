import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import type { MushafPage } from '@/domain/quran';
import {
  SwipePager,
  getWritingDirection,
  useReducedMotion,
  useSafeInsets,
  useStatusBarStyle,
  type PagerDrive,
} from '@/ui';

import { STORY_MOTION } from './config';
import { ReadsArabicPage } from './pages/phonetics-page';
import { GoalPage, RemindersPage, SetupPage } from './pages/settings-pages';
import { PageCopy, sceneLabelKey } from './pages/page-copy';
import type { PageProps } from './pages/page-props';
import { STORY_PAGES } from './pages';
import { pageSlide, pinnedPosition } from './paging';
import { previewStageOf } from './preview-stage';
import { buildRecitation, pageLines, type Recitation } from './recitation';
import { FriendsDemo } from './stage/friends-demo';
import { GardenStage, StageCaptions } from './stage/garden-stage';
import { MushafDemo } from './stage/mushaf-demo';
import { RecitedVerse } from './stage/recited-line';
import { RecognitionDemo } from './stage/recognition-demo';
import { isNear, type StageProps } from './stage/stage-props';
import { StageSky } from './stage/stage-sky';
import { VoiceThread } from './stage/voice-thread';
import {
  recognitionPageLayout,
  settingsPageLayout,
  stageLayout,
  voicePageLayout,
  type RecognitionPageLayout,
  type StageLayout,
  type VoicePageLayout,
} from './stage-layout';
import { StoryOverlay } from './story-overlay';
import { storyMarks } from './story-math';
import { storyPositionAt, storyStops } from './story-track';
import { useRunStageEngine, useStageEngine, type StageEngine } from './use-stage-engine';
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
 * stays and changes with the position: the garden grows, dries and revives, Al-Fatiha lights word
 * by word; then the voice page, the recognition story, friends, the goal and the reminders, and
 * "Créer mon jardin". Scrubbing back plays it backwards. No skip and no next button (owner's
 * decision). With "reduce motion", crossfades only.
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
  const { pages, pageIndex } = model;
  // The stage plays the story of sixteen pages; the ten pages one turns walk through it (v3).
  const marks = useMemo(() => storyMarks(STORY_PAGES), []);
  const stops = useMemo(() => storyStops(pages), [pages]);
  const storyIndex = Math.round(stops[pageIndex] ?? 0);
  const recitation = useMemo(() => (fatiha === null ? null : buildRecitation(fatiha)), [fatiha]);
  const base = useMemo(
    () => (size === null ? null : stageLayout({ ...size, top: insets.top, bottom: insets.bottom })),
    [size, insets.top, insets.bottom],
  );
  // Light status bar text over the dusk of the voice and listening pages, the phone's elsewhere (in
  // Dark Mode every sky takes its dusk values). Through the stack's own option: the StatusBar
  // component had no effect on iOS (audit of 27 November 2026, I3).
  useStatusBarStyle('onboarding', (pages[pageIndex]?.sky.dusk ?? 0) > 0.5 ? 'light' : null);
  // The voice and recognition pages stack their pieces from their measured words up (no overlap).
  const [measured, setMeasured] = useState<{
    voice?: number;
    recognition?: number;
    card?: number;
    goal?: number;
    reminders?: number;
  }>({});
  const onPanelHeight = useCallback((kind: 'goal' | 'reminders', height: number) => {
    setMeasured((now) => (now[kind] === height ? now : { ...now, [kind]: height }));
  }, []);
  // The settings panels, once measured, stay above the indicator (the garden above them shrinks).
  const layout = useMemo(() => {
    if (base === null) return null;
    const goal =
      measured.goal === undefined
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
      remindersTop: reminders?.top ?? base.remindersTop,
      remindersScale: reminders?.scale ?? base.remindersScale,
    };
  }, [base, measured.goal, measured.reminders]);
  const onCopyHeight = useCallback(
    (index: number, height: number) => {
      const kind = pages[index]?.kind;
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
      {layout === null || voice === null || recognition === null ? null : (
        <SwipePager
          pageCount={pages.length}
          page={pageIndex}
          onPageChange={actions.showPage}
          axis="horizontal"
          pageMotion="slide"
          release="projected"
          settleSpring={STORY_MOTION.pagingSettle}
          testID="onboarding-pager"
          onTouchStart={onTouchStart}
          renderDriver={renderDriver}
          renderBackground={(position) => (
            <Stage
              pagerPosition={position}
              stops={stops}
              engine={engine}
              layout={layout}
              pages={STORY_PAGES}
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
            />
          )}
          renderPage={(index, position) => (
            <Page
              index={index}
              position={position}
              layout={layout}
              engine={engine}
              reducedMotion={reducedMotion}
              sceneLabel={sceneLabel(index)}
              model={model}
              actions={actions}
              onPanelHeight={onPanelHeight}
              voice={voice}
              recognition={recognition}
              onCopyHeight={onCopyHeight}
            />
          )}
          renderOverlay={(position) => (
            <StoryOverlay
              pages={pages}
              pageIndex={pageIndex}
              position={position}
              stops={stops}
              layout={layout}
              isReplay={model.isReplay}
              showPage={actions.showPage}
            />
          )}
        />
      )}
    </View>
  );
}

/**
 * Everything behind the pages, which stays in place and changes with the position: the place in
 * the story of sixteen pages that the pager's position walks to (`storyPositionAt`).
 */
function Stage({
  pagerPosition,
  stops,
  ...props
}: Omit<StageProps, 'position'> &
  Omit<StoryStageProps, 'position'> & {
    pagerPosition: SharedValue<number>;
    stops: readonly number[];
  }) {
  const position = useDerivedValue(() => storyPositionAt(pagerPosition.get(), stops));
  return <StoryStage {...props} position={position} />;
}

type StoryStageProps = StageProps & {
  fatiha: MushafPage | null;
  recitation: Recitation | null;
  followY: SharedValue<number>;
  model: OnboardingModel;
  voice: VoicePageLayout;
  recognition: RecognitionPageLayout;
  onCardHeight: (height: number) => void;
};

/** The stage at its place in the story. */
function StoryStage({
  fatiha,
  recitation,
  followY,
  model,
  voice,
  recognition,
  onCardHeight,
  ...stage
}: StageProps & {
  fatiha: MushafPage | null;
  recitation: Recitation | null;
  followY: SharedValue<number>;
  model: OnboardingModel;
  voice: VoicePageLayout;
  recognition: RecognitionPageLayout;
  onCardHeight: (height: number) => void;
}) {
  const voices = useMemo(() => stage.pages.map((page) => page.voice), [stage.pages]);
  useRunStageEngine(stage.engine, {
    position: stage.position,
    voices,
    marks: stage.marks,
    recitation,
    reducedMotion: stage.reducedMotion,
  });
  const { marks, pageIndex } = stage;
  return (
    <>
      <StageSky {...stage} />
      <GardenStage {...stage} previewStage={previewStageOf(model.plan.hizbAfter30Days)} />
      <StageCaptions {...stage} previewHizb={model.plan.hizbAfter30Days} />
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
      <VoiceThread {...stage} followY={followY} />
      {pageIndex <= marks.voice ? <RecitedVerse {...stage} fatiha={fatiha} /> : null}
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
      {isNear(pageIndex, marks.friends) ? (
        <PageSlide {...stage} page={marks.friends}>
          {(held) => <FriendsDemo {...stage} position={held} heartPosition={stage.position} />}
        </PageSlide>
      ) : null}
    </>
  );
}

/**
 * A page's own demonstration (the mushaf, the recognition story, the friends) slides with its
 * page, by the whole width, and fades as `1 − 1.1 × distance` (MOTION-SPEC.md §4); inside, it
 * sees its page's position while it slides (`pinnedPosition`), so it does not also move by itself.
 */
function PageSlide({
  position,
  layout,
  reducedMotion,
  page,
  children,
}: Pick<StageProps, 'position' | 'layout' | 'reducedMotion'> & {
  page: number;
  children: (held: SharedValue<number>) => ReactNode;
}) {
  const isRightToLeft = getWritingDirection() === 'rtl';
  const held = useDerivedValue(() => pinnedPosition(position.get(), page));
  const style = useAnimatedStyle(() => {
    const look = pageSlide(position.get(), page, layout.width, isRightToLeft, reducedMotion);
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
    case 'voice':
      return <PageCopy {...pageProps} copyTop={voice.copyTop} onCopyHeight={onCopyHeight} />;
    case 'recognition':
      return <PageCopy {...pageProps} copyTop={recognition.copyTop} onCopyHeight={onCopyHeight} />;
    default:
      return <PageCopy {...pageProps} />;
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
