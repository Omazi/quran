import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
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
import { signatureInkOf } from './contemplation';
import { formatInlineDate, formatClockTime } from './format-date';
import { playFeedback } from './feedback-events';
import { FriendsChip, hasFriendLine } from './friends-chip';
import { GardenPanel } from './garden-panel';
import { useGardenShare } from './garden-share';
import { HoldRing } from './hold-ring';
import { HomeHeader, type HomeHeaderProps } from './home-header';
import type { HomeActions, HomeReadyModel } from './home-model';
import { homeTitleOf } from './home-title';
import type { NeighbourGardens } from './neighbours';
import { PassageOverlay } from './transitions/passage-overlay';
import { useHomePassage } from './transitions/use-home-passage';
import { homeSkyBodyCentre } from './sky-place';
import { homeLineOf, homeLineText } from './sky-line';
import { useDropHome } from './use-drop-home';
import { useShownPages } from './use-shown-pages';
import { isYoungDrought, skyIsGrey, youngGardenLabel } from './young-garden';
import { skyClock, useSkyChrome, useSunNotice, type SkyChrome } from './use-sky-chrome';

/** The scroll view's padding above the panel (`panelContent`). */
const PANEL_INSET = spacing.sm;
/** How far above the day's reading the foot veil starts to fade in. */
const FOOT_VEIL_FADE = spacing.xxl * 2;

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
  isFocused,
  chrome: givenChrome,
  gardenArt,
  datePreview,
  sunNotice: givenSunNotice,
  selfName = null,
}: LivingHomeProps) {
  const { t, i18n } = useGenderedTranslation('home');
  const { t: tGarden } = useGenderedTranslation('garden');
  const { t: tReader } = useTranslation('reader');
  // A garden that withers: the sky greys with it (planche-02, « Dix jours sans eau », D90). A young
  // garden with no plant yet has nothing to wither: it keeps the sky of the hour (D112).
  const skyChrome = useSkyChrome(undefined, skyIsGrey(model));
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
  // The line of the day and the words keep their old count until the drop lands (D90).
  const pages = useShownPages(model, isFocused);
  const { advance, hold: holdPages } = pages;
  // The word of the drop (« Une goutte pour l’oranger »), under the title for a moment (D90).
  const [dropWord, setDropWord] = useState<{ id: number; text: string } | null>(null);
  const growingKind = model.garden.nextElement?.element.kind ?? null;
  const onLanded = useCallback(() => {
    advance();
    if (growingKind === null) return;
    const text = tReader(`drop.toward.${growingKind}`);
    setDropWord((was) => ({ id: (was?.id ?? 0) + 1, text }));
    AccessibilityInfo.announceForAccessibility(text);
  }, [advance, growingKind, tReader]);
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
      if (isGliding) holdPages();
      else {
        cancelDrop();
        advance();
      }
    },
    [away, cancelDrop, holdPages, advance],
  );
  useEffect(() => {
    if (dropWord === null) return undefined;
    const timer = setTimeout(() => setDropWord(null), DROP_HOME_MOTION.wordShowMs);
    return () => clearTimeout(timer);
  }, [dropWord]);
  // « Contempler » (v3): hold the garden, nothing is left but the garden, the sky and a signature.
  const contemplation = useContemplation(controls, isMotionReduced, isFocused);
  const { enter: contemplate, hold, pull, pulled, ring } = contemplation;
  // Day one, before the first page: the plan in gold on the bare earth (rendu 4.5).
  const showsPlan =
    model.layout === 'growing' &&
    model.hizb.completed === 0 &&
    (model.growingPages?.read ?? 0) === 0;
  // What grows says itself in the title (D90); its plant has the ring of light.
  const title = homeTitleOf(
    model,
    { home: t, garden: tGarden, language: i18n.language },
    { growingRead: pages.shown.growing },
  );
  const growthRing = title.showsRing ? (isMotionReduced ? 'still' : 'pulse') : 'hidden';
  const contemplateAction = useMemo(
    () => ({ label: t('contemplate.action'), onActivate: contemplate }),
    [t, contemplate],
  );
  const onGrow = useCallback(() => playFeedback('grow'), []);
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
  const { width: viewWidth } = useWindowDimensions();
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
    });
  }, [headerBottom, headerTop, showsFriendLine, friendsPill, friendsRowTop, viewWidth]);
  const room = useMemo<StageRoom | null>(
    () =>
      headerBottom === null || panelTop === null ? null : { top: headerBottom, bottom: panelTop },
    [headerBottom, panelTop],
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
      framing: 'close',
      beforeGrow,
      hold,
      contemplateAction,
      contemplateRoom,
      pull,
      showsPlan,
      growthRing,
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
      contemplateRoom,
      pull,
      showsPlan,
      growthRing,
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
  const topStyle = useAnimatedStyle(() => ({
    opacity: (1 - away.get()) * shownChrome.get(),
    transform: [
      {
        translateY: -HOME_MOTION.topShift * away.get() - CONTEMPLATE_MOTION.topShift * aside.get(),
      },
    ],
  }));
  const veilStyle = useAnimatedStyle(() => ({ opacity: shownChrome.get() }));
  // Pulled down, the contemplated garden follows the finger and shrinks a little (rendu 4.17).
  const gardenStyle = useAnimatedStyle(() => {
    const { shrinkTo, shrinkOver } = CONTEMPLATE_MOTION.pull;
    const share = Math.min(pulled.get() / shrinkOver, 1);
    return {
      transform: [{ translateY: pulled.get() }, { scale: 1 - (1 - shrinkTo) * share }],
    };
  });
  const dockStyle = useAnimatedStyle(() => ({
    opacity: shownChrome.get(),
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
  const tip = useContemplateTip(
    isFocused && model.layout === 'growing' && !showsPlan && headerBottom !== null,
  );
  const { retire: retireTip } = tip;
  useEffect(() => {
    if (contemplation.isOn) retireTip();
  }, [contemplation.isOn, retireTip]);
  const gardenShare = useGardenShare({ displayName: selfName });
  const { share: shareGarden } = gardenShare;
  const onShare = useCallback(
    () =>
      shareGarden({
        garden: model.garden,
        art: gardenArt?.art,
        tint: gardenArt?.tint ?? null,
        sky,
        hizb: hizbShown,
      }),
    [shareGarden, model.garden, gardenArt, sky, hizbShown],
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
      {/* The sun and the moon in the sky, beside or under the friend line (audit A à Z). Until
          the header is laid out, none: they never show where they would not stay. */}
      {skyBodyCentre === undefined ? null : (
        <SkyLights sky={sky} centre={skyBodyCentre} testID="home-sky-lights" />
      )}
      <Animated.View style={[StyleSheet.absoluteFill, gardenStyle]} testID="home-garden-layer">
        <GardenView3D
          state={model.garden}
          playsGrowth
          isActive={isFocused}
          living={living}
          art={gardenArt?.art}
          tint={gardenArt?.tint ?? null}
          label={isYoungDrought(model) ? youngGardenLabel(model.garden, tGarden) : undefined}
          hintPlacement="none"
          testID="home-garden-3d"
        />
      </Animated.View>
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
          >
            <HomeHeader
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
            <View style={styles.friends} pointerEvents="box-none" onLayout={onFriendsRowLayout}>
              <FriendsChip
                neighbours={neighbours}
                onOpenFriend={openFriend}
                glass={{ appearance, veil: chrome.chipVeil }}
                onLayout={setFriendsPill}
              />
            </View>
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
                  <Icon symbol={HOME_SYMBOLS.drop} textStyle="subhead" color="water" />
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
              pagesShown={pages.shown.today}
              onRead={(button) =>
                passage.start('read', button, { afterPassage: openReader, plain: readAndWater })
              }
              // « Reconnaître » is the rosette of the tab bar now (D89): no button here.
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
          onShare={onShare}
          isSharing={gardenShare.isBusy}
          onSignatureTop={setSignatureTop}
        />
        {gardenShare.host}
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
