import { useMemo, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { LocalDate } from '@/domain/shared/local-date';
import type { SunNotice } from '@/domain/sun';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  ContentUnavailable,
  GradientBackdrop,
  layout,
  spacing,
  useColors,
  useReducedMotion,
  useSafeInsets,
  type BackdropName,
  type IconSymbol,
} from '@/ui';

import type { Arrival } from './arrival';
import { useArrivalAfterMoment } from './arrival-hold';
import { ArrivalSheet } from './arrival-sheet';
import { DeadGarden } from './dead-garden';
import { playFeedback } from './feedback-events';
import { GardenStage } from './garden-stage';
import { HomeHeader, type HomeHeaderProps } from './home-header';
import type { HomeActions, HomeLayout, HomeModel, HomeReadyModel } from './home-model';
import type { HomeStory } from './home-story';
import { KhatmaComplete } from './khatma-complete';
import { LivingHome, type HomeGardenArt } from './living-home';
import type { NeighbourGardens } from './neighbours';
import { isStatePreviewAvailable, useStatePreviewSheet } from './state-preview';
import type { SkyChrome } from './use-sky-chrome';

const UNAVAILABLE_SYMBOL: IconSymbol = { ios: 'leaf', android: 'eco' };

/** The gradient behind each layout of the mockups. */
const BACKDROPS: Readonly<Record<HomeLayout, BackdropName>> = {
  growing: 'growing',
  thirsty: 'thirsty',
  dead: 'dead',
  complete: 'complete',
};

/**
 * Room above the content for the gradient: the status bar, and the bounce of the scroll view
 * when it is pulled down, so that the top of the screen never shows the canvas.
 */
const PULL_ROOM = spacing.xxl * 4;

export interface HomeScreenProps {
  model: HomeModel;
  actions: HomeActions;
  today: LocalDate;
  neighbours: NeighbourGardens;
  /** The person's name in the app, for the signature of a contemplated garden (v3). */
  selfName?: string | null;
  /** Tests give what the sun does near sunrise and sunset; the app reads the real sun. */
  sunNotice?: SunNotice | null;
  arrival: Arrival | null;
  /** The screen is in front (not under the reader): the garden's growth plays when it is. */
  isFocused?: boolean;
  /** Tests give the sky; the app follows the real local hour. */
  chrome?: SkyChrome;
  /** The art of the person's level garden (D46), from `useGardenArt`; none: the first garden. */
  gardenArt?: HomeGardenArt;
  /** The first day told by the home itself (D150): see `HomeStory`. */
  story?: HomeStory;
}

/**
 * The home screen, the "Jardin" tab. A growing or thirsty garden is the living garden of the
 * validated "wow" mockup (docs/design/maquette-wow, 27 November 2026): the garden full screen
 * under the sky of the hour, the rest on glass (`LivingHome`). The dry earth (mort.png) and the
 * completed khatma (khatm.png) keep their own pages, on their gradient.
 *
 * It only shows what it receives.
 */
export function HomeScreen(props: HomeScreenProps) {
  const preview = useStatePreviewSheet();
  const datePreview = isStatePreviewAvailable
    ? { onOpen: preview.open, hint: preview.hint }
    : undefined;
  return (
    <>
      <HomeScreenBody {...props} datePreview={datePreview} />
      {preview.sheet}
    </>
  );
}

type BodyProps = HomeScreenProps & { datePreview: HomeHeaderProps['datePreview'] };

/**
 * The actions, with the sound of a screen that opens out of its button (the reader, the listening,
 * a friend's garden; audit of 27 November 2026, M2: `open` was played nowhere).
 */
function useOpeningActions(actions: HomeActions): HomeActions {
  return useMemo(
    () => ({
      ...actions,
      // The passage from the home garden (`shared`) is passed on: without it the reader would
      // open with the system's animation over the page that has already risen.
      readAndWater: (passage) => {
        playFeedback('open');
        actions.readAndWater(passage);
      },
      recognize: (passage) => {
        playFeedback('open');
        actions.recognize(passage);
      },
      openFriend: (userId: string) => {
        playFeedback('open');
        actions.openFriend(userId);
      },
    }),
    [actions],
  );
}

function HomeScreenBody(props: BodyProps) {
  const { model } = props;
  const actions = useOpeningActions(props.actions);
  // The sheet of a finished hizb rises after the garden's moment, not over it (D111).
  const isMotionReduced = useReducedMotion();
  const held = useArrivalAfterMoment({
    arrival: props.arrival,
    isFocused: props.isFocused ?? true,
    isMotionReduced,
  });
  if (model.status !== 'ready') return <UnavailableHome {...props} />;
  if (model.layout === 'growing' || model.layout === 'thirsty') {
    return (
      <>
        <LivingHome
          model={model}
          actions={actions}
          today={props.today}
          neighbours={props.neighbours}
          selfName={props.selfName ?? null}
          sunNotice={props.sunNotice}
          isFocused={props.isFocused ?? true}
          chrome={props.chrome}
          gardenArt={props.gardenArt}
          datePreview={props.datePreview}
          onGardenMoment={held.onGardenMoment}
          story={props.story}
        />
        {model.layout === 'growing' && held.arrival !== null ? (
          <ArrivalSheet
            arrival={held.arrival}
            onDismiss={actions.dismissArrival}
            onShare={actions.share}
          />
        ) : null}
      </>
    );
  }
  return (
    <HomeFrame layout={model.layout} datePreview={props.datePreview}>
      {model.layout === 'complete' && model.completedKhatma !== null ? (
        <KhatmaComplete
          garden={model.garden}
          khatma={model.completedKhatma}
          onShare={actions.share}
          onStartNext={() =>
            actions.startNewKhatma(model.completedKhatma?.nextKhatmaFirstPage ?? 1)
          }
        />
      ) : (
        <DeadHome {...props} model={model} actions={actions} />
      )}
    </HomeFrame>
  );
}

/** The canvas, the scroll view and, behind the top of it, the gradient of the layout. */
function HomeFrame({
  layout: homeLayout,
  datePreview,
  children,
}: {
  layout: HomeLayout;
  datePreview: HomeHeaderProps['datePreview'];
  children: ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeInsets();
  // iOS insets a scroll view for the status bar and the tab bar by itself; elsewhere the safe
  // area is added here.
  const ownsInsets = Platform.OS !== 'ios';
  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]} testID="home">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          ownsInsets ? { paddingTop: insets.top, paddingBottom: insets.bottom } : null,
        ]}
        testID="home-list"
      >
        {
          // The dry earth and the completed khatma lie on their gradient from top to bottom; the
          // other layouts draw it behind the garden only (`GardenHome`).
          homeLayout === 'dead' || homeLayout === 'complete' ? (
            <GradientBackdrop
              name={BACKDROPS[homeLayout]}
              extendUp={insets.top + PULL_ROOM}
              style={styles.backdrop}
            />
          ) : null
        }
        {children}
      </ScrollView>
      {
        // The completed khatma has no date to press: in a test build, the long-press goes on the
        // status bar's strip instead, which holds nothing and draws nothing.
        homeLayout === 'complete' && datePreview !== undefined ? (
          <Pressable
            onLongPress={datePreview.onOpen}
            accessibilityRole="text"
            accessibilityLabel={datePreview.hint}
            style={[styles.previewStrip, { height: Math.max(insets.top, layout.touchTarget) }]}
            testID="home-date"
          />
        ) : null
      }
    </View>
  );
}

/** The dry earth (mort.png): the header, the earth in the middle, what brings it back. */
function DeadHome({
  model,
  actions,
  today,
  isFocused = true,
  gardenArt,
  datePreview,
}: BodyProps & { model: HomeReadyModel }) {
  return (
    <>
      <View style={styles.deadStage}>
        <HomeHeader
          today={today}
          streak={model.streakDays > 0 ? { kind: 'days', days: model.streakDays } : null}
          datePreview={datePreview}
        />
        <View style={styles.deadEarth}>
          <GardenStage garden={model.garden} isActive={isFocused} gardenArt={gardenArt} />
        </View>
      </View>
      <View style={styles.deadFoot}>
        <DeadGarden model={model} onRead={actions.readAndWater} />
      </View>
    </>
  );
}

/**
 * The garden could not be computed: the system's empty state says what happened and what to do,
 * without blame and without "we", and a button lets the person try again (writing.md › Best
 * practices: clear next steps, and a button to take them).
 */
function UnavailableHome({ actions, today, datePreview }: BodyProps) {
  const { t } = useGenderedTranslation('home');
  return (
    <HomeFrame layout="growing" datePreview={datePreview}>
      <HomeHeader today={today} streak={null} datePreview={datePreview} />
      <ContentUnavailable
        title={t('unavailable.title')}
        description={t('unavailable.description')}
        symbol={UNAVAILABLE_SYMBOL}
        testID="home-unavailable"
      />
      <View style={styles.unavailableAction}>
        {/* The app's own capsule (D87): the system button alone in its host did not answer. */}
        <ActionButton label={t('unavailable.retry')} onPress={actions.retry} testID="home-retry" />
      </View>
    </HomeFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: spacing.xl },
  previewStrip: { position: 'absolute', top: 0, start: 0, end: 0 },
  backdrop: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
  deadStage: { flexGrow: 1 },
  deadFoot: { paddingBottom: spacing.md },
  deadEarth: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.lg },
  unavailableAction: { paddingHorizontal: layout.screenMargin, paddingVertical: spacing.md },
});
