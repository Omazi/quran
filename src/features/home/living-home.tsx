import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { LocalDate } from '@/domain/shared/local-date';
import type { SunNotice } from '@/domain/sun';
import {
  GardenView3D,
  SkyLights,
  gardenLifeOf,
  mixHex,
  type GardenArt,
  type GardenControls,
  type GardenSceneTint,
  type LivingGarden,
  type StageRoom,
} from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import { DropOverlay } from '@/features/reader/drop-overlay';
import {
  AppearanceScope,
  ScrollEdgeVeil,
  SkyGradient,
  colorValuesFor,
  layout,
  spacing,
  useReducedMotion,
  useSafeInsets,
  useStatusBarStyle,
} from '@/ui';

import { calloutContentOf } from './callout-content';
import type { CalloutBounds } from './callout-placement';
import { CONTEMPLATE_MOTION, HOME_MOTION } from './config';
import { ContemplateLayer, useContemplation } from './contemplate-layer';
import { signatureInkOf } from './contemplation';
import { formatInlineDate, formatClockTime } from './format-date';
import { playFeedback } from './feedback-events';
import { FriendsChip } from './friends-chip';
import { GardenPanel } from './garden-panel';
import { GrowthCallout, useCalloutPlacement } from './growth-callout';
import { HomeHeader, type HomeHeaderProps } from './home-header';
import type { HomeActions, HomeReadyModel } from './home-model';
import type { NeighbourGardens } from './neighbours';
import { PassageOverlay } from './transitions/passage-overlay';
import { useHomePassage } from './transitions/use-home-passage';
import { homeLineOf, homeLineText } from './sky-line';
import { useDropHome } from './use-drop-home';
import { skyClock, useSkyChrome, useSunNotice, type SkyChrome } from './use-sky-chrome';

/** The scroll view's padding above the panel (`panelContent`). */
const PANEL_INSET = spacing.sm;

/** The art of a level garden on the home screen (from `useGardenArt` in the route). */
export interface HomeGardenArt {
  readonly art: GardenArt;
  readonly tint: GardenSceneTint | null;
}

export interface LivingHomeProps {
  model: HomeReadyModel;
  actions: HomeActions;
  today: LocalDate;
  neighbours: NeighbourGardens;
  avatarInitial: string | null;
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
  avatarInitial,
  isFocused,
  chrome: givenChrome,
  gardenArt,
  datePreview,
  sunNotice: givenSunNotice,
  selfName = null,
}: LivingHomeProps) {
  const { t, i18n } = useGenderedTranslation('home');
  const { t: tGarden } = useGenderedTranslation('garden');
  const window = useWindowDimensions();
  const skyChrome = useSkyChrome();
  const chrome = givenChrome ?? skyChrome;
  const realSunNotice = useSunNotice();
  const sunNotice = givenSunNotice === undefined ? realSunNotice : givenSunNotice;
  const { sky, appearance } = chrome;
  const isMotionReduced = useReducedMotion();
  const insets = useSafeInsets();
  // The time and the battery follow the sky, not the phone (audit of 27 November 2026, I3); the
  // tab bar follows them. Only while the garden is in front: another tab has its own.
  useStatusBarStyle('tabs', isFocused ? (appearance === 'dark' ? 'light' : 'dark') : null);
  const visibleElements = model.garden.visibleElements;
  const life = useMemo(
    () => gardenLifeOf(visibleElements, { isLowPower: false, isMotionReduced }),
    [visibleElements, isMotionReduced],
  );

  const controls = useRef<GardenControls | null>(null);
  const onControlsReady = useCallback((next: GardenControls | null) => {
    controls.current = next;
  }, []);
  const away = useSharedValue(0);
  // The drop of the page read comes home and falls on the tree (v3).
  const dropHome = useDropHome(insets.top);
  const { cancel: cancelDrop } = dropHome;
  const onGlideChange = useCallback(
    (isGliding: boolean) => {
      away.set(
        withTiming(isGliding ? 1 : 0, {
          duration: isGliding ? HOME_MOTION.topOutMs : HOME_MOTION.topInMs,
        }),
      );
      if (!isGliding) cancelDrop();
    },
    [away, cancelDrop],
  );
  // « Contempler » (v3): hold the garden, nothing is left but the garden, the sky and a signature.
  const contemplation = useContemplation(controls, isMotionReduced, isFocused);
  const { enter: contemplate, hold } = contemplation;
  const contemplateAction = useMemo(
    () => ({ label: t('contemplate.action'), onActivate: contemplate }),
    [t, contemplate],
  );
  const onGrow = useCallback(() => playFeedback('grow'), []);
  // The room the layout leaves the garden (« l'île entière », point 2): under the header and the
  // friend line, over the panel, whose top is the « Aujourd'hui » block. Both are measured in the
  // overlay, which covers the screen from its top: their positions are the screen's, safe area
  // included.
  const [headerBottom, setHeaderBottom] = useState<number | null>(null);
  const [panelTop, setPanelTop] = useState<number | null>(null);
  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setHeaderBottom(y + height);
  }, []);
  const onPanelLayout = useCallback((event: LayoutChangeEvent) => {
    // The panel starts below the scroll view's own padding.
    setPanelTop(event.nativeEvent.layout.y + PANEL_INSET);
  }, []);
  const room = useMemo<StageRoom | null>(
    () =>
      headerBottom === null || panelTop === null ? null : { top: headerBottom, bottom: panelTop },
    [headerBottom, panelTop],
  );
  // What grows, pinned to the plant (home design B): the room it may use is the garden's, between
  // the screen's margins, a little away from the header and from the water button.
  const callout = calloutContentOf(model, { home: t, garden: tGarden, language: i18n.language });
  const calloutBounds = useMemo<CalloutBounds | null>(
    () =>
      headerBottom === null || panelTop === null
        ? null
        : {
            left: insets.left + layout.screenMargin,
            right: window.width - insets.right - layout.screenMargin,
            top: headerBottom + layout.callout.clearance,
            bottom: panelTop - layout.callout.clearance,
          },
    [headerBottom, panelTop, insets.left, insets.right, window.width],
  );
  const calloutPlacement = useCalloutPlacement(callout.anchor, calloutBounds);
  const onAnchors = calloutPlacement.onAnchors;
  const calloutMaxWidth = Math.min(
    layout.callout.maxWidth,
    window.width - insets.left - insets.right - 2 * layout.screenMargin,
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
  const living = useMemo<LivingGarden>(
    () => ({
      sky,
      life,
      onGrow,
      onGlideChange,
      onControlsReady,
      room,
      beforeGrow,
      hold,
      contemplateAction,
      onAnchors,
      contemplateRoom,
    }),
    [
      sky,
      life,
      onGrow,
      onGlideChange,
      onControlsReady,
      room,
      beforeGrow,
      hold,
      contemplateAction,
      onAnchors,
      contemplateRoom,
    ],
  );
  // The passages to the reader and to the listening (maquette-wow toReader, toListen).
  const passage = useHomePassage(isFocused);
  const { readAndWater, recognize } = actions;
  const openReader = useCallback(() => readAndWater('shared'), [readAndWater]);
  const openListening = useCallback(() => recognize('shared'), [recognize]);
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
  const topStyle = useAnimatedStyle(() => ({
    opacity: (1 - away.get()) * shownChrome.get(),
    transform: [
      {
        translateY: -HOME_MOTION.topShift * away.get() - CONTEMPLATE_MOTION.topShift * aside.get(),
      },
    ],
  }));
  const veilStyle = useAnimatedStyle(() => ({ opacity: shownChrome.get() }));
  const dockStyle = useAnimatedStyle(() => ({
    opacity: shownChrome.get(),
    transform: [{ translateY: CONTEMPLATE_MOTION.bottomShift * aside.get() }],
  }));
  // The line above the title (v3): the drought, the real sun near sunrise and sunset, or the date.
  const line = homeLineText(
    homeLineOf(
      { layout: model.layout, daysWithoutReading: model.drought?.daysWithoutReading ?? null },
      sunNotice,
    ),
    t,
  );
  // The signature's ink is read on the foot of the sky, where it sits (`signatureInkOf`).
  const skyBottom = mixHex(sky.low, sky.mid, 0.25);
  const signatureInk = signatureInkOf(skyBottom, {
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

  return (
    <View style={styles.screen} testID="home">
      <SkyGradient top={sky.top} mid={sky.mid} low={sky.low} bottom={skyBottom} />
      <SkyLights sky={sky} testID="home-sky-lights" />
      <View style={StyleSheet.absoluteFill} testID="home-garden-layer">
        <GardenView3D
          state={model.garden}
          playsGrowth
          isActive={isFocused}
          living={living}
          art={gardenArt?.art}
          tint={gardenArt?.tint ?? null}
          hintPlacement="none"
          testID="home-garden-3d"
        />
      </View>
      <AppearanceScope appearance={appearance}>
        <Animated.View style={[styles.veil, veilStyle]} pointerEvents="none">
          <ScrollEdgeVeil appearance={appearance} opacity={chrome.headerVeil} style={styles.fill} />
        </Animated.View>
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
          >
            <HomeHeader
              today={today}
              line={line}
              streakDays={model.streakDays}
              avatarInitial={avatarInitial}
              onOpenProfile={actions.openProfile}
              glass={{ appearance, veil: chrome.chipVeil }}
              datePreview={datePreview}
            />
            <View style={styles.friends} pointerEvents="box-none">
              <FriendsChip
                neighbours={neighbours}
                appearance={appearance}
                veil={chrome.chipVeil}
                onOpenFriend={openFriend}
              />
            </View>
          </Animated.View>
          {/* Read after the header and before « Lire et arroser » (voiceover.md › Navigation). */}
          <GrowthCallout
            content={callout}
            placement={calloutPlacement}
            appearance={appearance}
            veil={chrome.calloutVeil}
            maxWidth={calloutMaxWidth}
            chrome={shownChrome}
            isMotionReduced={isMotionReduced}
            onLookAtGrowth={() => controls.current?.lookAtGrowth()}
          />
          {/* The garden shows through here: only the callout is pinned over it. */}
          <View style={styles.room} pointerEvents="none" />
          <AnimatedScrollView
            style={[styles.panelScroll, dockStyle]}
            onLayout={onPanelLayout}
            contentContainerStyle={styles.panelContent}
            bounces={false}
            showsVerticalScrollIndicator={false}
          >
            <GardenPanel
              model={model}
              appearance={appearance}
              veil={chrome.panelVeil}
              onRead={(button) =>
                passage.start('read', button, { afterPassage: openReader, plain: readAndWater })
              }
              onRecognize={(button) =>
                passage.start('recognize', button, {
                  afterPassage: openListening,
                  plain: recognize,
                })
              }
            />
          </AnimatedScrollView>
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
          onSignatureTop={setSignatureTop}
        />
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
  veil: { position: 'absolute', top: 0, start: 0, end: 0, height: layout.homeHeaderVeil },
  top: { rowGap: spacing.md },
  friends: { paddingHorizontal: layout.screenMargin },
  room: { flex: 1, minHeight: spacing.none },
  panelScroll: { flexGrow: 0, flexShrink: 1 },
  panelContent: { paddingHorizontal: spacing.sm + spacing.xs, paddingVertical: PANEL_INSET },
});
