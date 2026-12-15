import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { gardenPackDownloadsStarted } from '@/data/garden-art';
import type { GardenState } from '@/domain/garden';
import { styleOfLevel } from '@/domain/levels';
import { useGenderedTranslation } from '@/features/gender';
import { genderContext } from '@/i18n';
import { publishHandle } from '@/features/screen-check/handles';
import {
  GARDEN_PICTURE_ASPECT_RATIO,
  GardenView3D,
  gardenLifeOf,
  mixHex,
  SkyLights,
  type LivingGarden,
  type SkyState,
  type StageRoom,
} from '@/features/garden';
import { useSkyChrome } from '@/features/home/use-sky-chrome';
import {
  FriendLevelSection,
  GardenWaiting,
  useGardenArt,
  type GardenViewBadge,
  type StyleArt,
} from '@/features/gardens';
import {
  ActionButton,
  AppearanceScope,
  AppText,
  Card,
  EdgeVeil,
  ExampleChip,
  GlassSurface,
  type IconSymbol,
  layout,
  pieceSizes,
  Placeholder,
  radius,
  SkyGradient,
  spacing,
  stateOpacity,
  useColors,
  useColorValues,
} from '@/ui';

import { visitSummary } from './friend-words';
import { isThirstyFriend } from './friends-list-model';
import {
  FriendsButtonPair,
  FriendsRow,
  FriendsSeparator,
  useButtonPairLayout,
} from './friends-kit';
import { RisingHeart, useRisingHeart } from './rising-heart';
import type { FriendPageModel } from './friends-model';
import type { ShownRefusal } from './refusal';
import { FriendsUnavailable } from './screen-states';
import type { FriendPageActions } from './use-friends';
import { useVisibleArea } from './visible-area';

const HEART: IconSymbol = { ios: 'heart', android: 'favorite_border' };
const CHECK: IconSymbol = { ios: 'checkmark', android: 'check' };

/** The foot of the sky, a quarter of the way back to its middle, as the home sky. */
const SKY_FOOT = 0.25;
/** How often the page tells where it is scrolled, for the grabber (one frame at 60 Hz). */
const SCROLL_EVENT_THROTTLE_MS = 16;
/** The grabber's bar under the top edge of the sheet (`.sheet` padding-top, ui-award). */
const GRABBER_TOP = spacing.sm + spacing.xs / 2;
const BOOK: IconSymbol = { ios: 'book', android: 'menu_book' };

/** One item of the More menu of the bar. */
export interface FriendOptionsItem {
  readonly label: string;
  readonly isDestructive: boolean;
  readonly onPress: () => void;
  /** For the buttons at the end of the page, where the system menu does not exist (web). */
  readonly testID?: string;
}

/** The More menu of the bar (pull-down-buttons.md › Mobile: a More pull-down button). */
export interface FriendOptionsMenu {
  /** What VoiceOver says of the ellipsis button. */
  readonly label: string;
  readonly items: readonly FriendOptionsItem[];
}

export interface FriendScreenProps {
  model: FriendPageModel;
  refusal: ShownRefusal | null;
  actions: FriendPageActions;
  /** "Lire avec …": the person's own reader, where they left off. */
  openReader?: () => void;
  /**
   * Draws the More menu in the navigation bar (the route does, with the system's menu). Without
   * it, removing and blocking are buttons at the end of the page.
   */
  renderOptions?: (menu: FriendOptionsMenu) => ReactNode;
  /**
   * The page is in front. The page stays mounted in its tab while another tab is chosen: its 3D
   * garden lets its GL context go until it is in front again (D57). Defaults to true.
   */
  isFocused?: boolean;
  /** Opens the garden of a badge of the shelf (the garden viewer). */
  openBadgeGarden?: (badge: GardenViewBadge) => void;
  /**
   * Told the appearance of the words over the sky of the hour, for the system bar that floats over
   * it (its back button and its title: dark by day, light at night).
   */
  onBarAppearance?: (appearance: 'light' | 'dark') => void;
}

/** Numbers in the language of the interface, with the digits the rest of the app uses. */
function formatNumber(value: number, language: string): string {
  return new Intl.NumberFormat(`${language}-u-nu-latn`).format(value);
}

/**
 * A friend's page, as the owner validated it (maquettes 2026-11-26, "friend", after visite.png),
 * with the A-to-Z audit (board `08-jardin-proche`, D109): the friend's name is the page's title, in
 * the serif at the leading edge, « Exemple » beside it and the line of the garden under it (audit
 * 45; typography.md: one strong text to start); the bar keeps the system's back button and the
 * More menu, without a title of its own (toolbars.md › Titles: an empty title area when titling
 * would repeat the content); the garden whole, framed as an island (audit 46: it was cut on three
 * sides); the card a sheet with its grabber (sheets.md › Include a grabber in a resizable sheet:
 * pressing it, or dragging the page, raises the card to show the rest); and a veil of the sky under
 * the tab bar, so that nothing reads through its glass (audit 47; liquid-glass.md › Review
 * checklist, 6).
 *
 * The first screen is the part the bars leave visible (`useVisibleArea`; layout.md › Guides and
 * safe areas): the garden fills it edge to edge down to the card, which rests just above the tab
 * bar, so both buttons show without scrolling and no empty band is left. The card: the friend's
 * initial and name, the line "42 hizb sur 60, arrosé depuis 21 jours", sixty dots for the sixty
 * hizb, three figures side by side (the streak, the verses read, the level), and two capsule
 * buttons, "Encourager" soft and "Lire avec …" green (buttons.md › Style: style, not size, tells
 * the preferred one). The back button is the system's navigation bar's; the ellipsis is the
 * system's More menu (pull-down-buttons.md › Mobile), whose items, both destructive, still ask
 * with an action sheet (› Best practices; action-sheets.md › Best practices).
 *
 * Below the first screen, the rest of what the friend shares (D23, D37): khatmas, words and the
 * hasanat as an estimate, in a card of the same kind.
 */
export function FriendScreen({
  model,
  refusal,
  actions,
  openReader,
  renderOptions,
  isFocused = true,
  openBadgeGarden,
  onBarAppearance,
}: FriendScreenProps) {
  const { t, i18n } = useGenderedTranslation('friends');
  const isThirsty = model.status === 'friend' && isThirstyFriend(model.card);
  // The sky of the real hour, grey over a garden without water (D90), as the home's.
  const chrome = useSkyChrome(undefined, isThirsty);
  const skyColors = useColorValues(chrome.appearance);
  const { width } = useWindowDimensions();
  const [headBottom, setHeadBottom] = useState<number | null>(null);
  const [sheetTop, setSheetTop] = useState<number | null>(null);
  const room = useMemo<StageRoom | null>(
    () =>
      headBottom === null || sheetTop === null || sheetTop <= headBottom
        ? null
        : { top: headBottom, bottom: sheetTop },
    [headBottom, sheetTop],
  );
  const {
    containerRef: heartRoom,
    sourceRef: heartSource,
    setTarget: setFountain,
    skip: skipHeart,
    progress: heartProgress,
    path: heartPath,
    isMotionReduced,
  } = useRisingHeart(
    model.status === 'friend' && model.encouragedToday,
    // Until the garden tells where its fountain is: the middle of the garden's room.
    room === null ? null : { x: width / 2, y: (room.top + room.bottom) / 2 },
  );
  const onHeadLayout = (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setHeadBottom(y + height);
  };
  const onSheetLayout = (event: LayoutChangeEvent) => setSheetTop(event.nativeEvent.layout.y);
  useEffect(() => onBarAppearance?.(chrome.appearance), [onBarAppearance, chrome.appearance]);
  // Measured after the first layout; until then the window under both bars, never nothing: a 3D
  // garden asked to fill a flat area makes a context with no pixels (iOS check of 683ad8d).
  const { area, ref: pageRef, onLayout } = useVisibleArea();
  const { fontScale } = useWindowDimensions();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  // How far the page is scrolled: the grabber raises the card, or lays it back down.
  const scrolled = useRef(0);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrolled.current = event.nativeEvent.contentOffset.y;
  };
  const raiseOrLower = () => {
    // The card rises to the top of what the bars leave (a sheet at its large detent), or back.
    const raised = sheetTop ?? area.height;
    const target = scrolled.current >= raised / 2 ? 0 : raised;
    scroller.current?.scrollTo({ y: target, animated: !isMotionReduced });
  };
  const { encourage } = actions;
  // The iOS check's automatic run presses Encourager and scrolls the page through these; nothing
  // in any other build (the handle is only kept when the check opened it).
  useEffect(
    () =>
      publishHandle('friend-page', {
        encourage,
        scrollTo: (y: number) => scroller.current?.scrollTo({ y, animated: true }),
      }),
    [encourage],
  );
  // The two labels under the figures; the pair goes one under the other when one needs two lines.
  const encourageLabel =
    model.status !== 'friend'
      ? ''
      : model.encouragedToday
        ? t('friend.encouraged', { context: genderContext(model.card.gender) })
        : t('friend.encourageShort');
  const readLabel =
    model.status !== 'friend'
      ? ''
      : t('friend.readWith', {
          name: model.card.name,
          verb: t('friend.readVerb'),
          context: genderContext(model.card.gender),
        });
  const buttons = useButtonPairLayout(`${encourageLabel}|${readLabel}`);
  if (model.status === 'unavailable') {
    return (
      <FriendsUnavailable
        title={t('friend.unavailableTitle')}
        description={t('friend.unavailableText')}
        testID="friend-unavailable"
      />
    );
  }
  if (model.status === 'not-friend') {
    return (
      <FriendsUnavailable
        title={model.name}
        description={t('friend.notFriend', { name: model.name })}
        testID="friend-not-friend"
      />
    );
  }
  const { card, level, streakDays } = model;
  const name = card.name;
  const skyFoot = mixHex(chrome.sky.low, chrome.sky.mid, SKY_FOOT);
  // The words about the friend follow what they say they are; those to me follow what I say (the
  // hook adds it unless a text gives this context, which is then the friend's).
  const friendContext = genderContext(card.gender);
  const number = (value: number) => formatNumber(value, i18n.language);
  const confirmation = (kind: 'remove' | 'block') => ({
    title: t(`friend.${kind}Title`, { name, context: friendContext }),
    message: t(`friend.${kind}Message`, { name, context: friendContext }),
    confirmLabel: t(`friend.${kind}Confirm`),
    cancelLabel: t('friend.cancel'),
  });
  const menu: FriendOptionsMenu = {
    label: t('friend.options'),
    items: [
      // Pin first; the two that cannot be undone last, in red (context-menus.md › Best practices).
      ...(actions.pin === undefined || (actions.pin.toggle === null && !actions.pin.isPinned)
        ? []
        : [
            {
              label: t(actions.pin.isPinned ? 'friend.unpin' : 'friend.pin'),
              isDestructive: false,
              onPress: () => actions.pin?.toggle?.(),
              testID: 'friend-pin',
            },
          ]),
      {
        label: t('friend.remove'),
        isDestructive: true,
        onPress: () => actions.remove(confirmation('remove')),
        testID: 'friend-remove',
      },
      {
        label: t('friend.block', { name }),
        isDestructive: true,
        onPress: () => actions.block(confirmation('block')),
        testID: 'friend-block',
      },
    ],
  };

  return (
    <View
      ref={pageRef}
      onLayout={onLayout}
      onTouchStart={skipHeart}
      style={styles.screen}
      testID="friend"
    >
      {/* The sky of the hour behind the whole page, the home's own (D51, D88). */}
      <SkyGradient
        top={chrome.sky.top}
        mid={chrome.sky.mid}
        low={chrome.sky.low}
        bottom={skyFoot}
      />
      <ScrollView
        ref={scroller}
        // The page keeps clear of the bars itself, with the measured area: the first screen is
        // then exactly what shows between them.
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          styles.content,
          { paddingTop: area.top, paddingBottom: area.bottom + spacing.xl },
        ]}
        scrollIndicatorInsets={{ top: area.top, bottom: area.bottom }}
        onScroll={onScroll}
        scrollEventThrottle={SCROLL_EVENT_THROTTLE_MS}
        testID="friend-scroll"
      >
        {/* The first screen: the garden full under its sky, the glass sheet at the bottom. */}
        <View
          ref={heartRoom}
          collapsable={false}
          style={[styles.firstScreen, { minHeight: area.height }]}
          testID="friend-first-screen"
        >
          {/* D162: the garden takes the finger (it turns and zooms); the sky's lights do not. */}
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <SkyLights sky={chrome.sky} testID="friend-sky-lights" />
            </View>
            {card.garden === null ? (
              <View style={styles.hiddenRoom}>
                <Placeholder
                  name={t('card.hidden')}
                  style={styles.hiddenGarden}
                  testID="friend-garden-hidden"
                />
              </View>
            ) : (
              <FriendGarden
                state={card.garden}
                level={level?.level ?? null}
                name={name}
                appearance={chrome.appearance}
                isFocused={isFocused}
                sky={chrome.sky}
                room={room}
                onFountain={setFountain}
              />
            )}
          </View>
          <AppearanceScope appearance={chrome.appearance}>
            {/* Words over the garden, nothing to press: its touches go to the garden (D162). */}
            <View
              style={styles.head}
              onLayout={onHeadLayout}
              pointerEvents="none"
              testID="friend-head"
            >
              {/* An example friend's name and its mark are read as one: « Exemple : Mostapha »
                  (D119). A real friend's name is read as it is. */}
              <View
                style={styles.nameRow}
                accessible={model.isDemonstration}
                accessibilityLabel={
                  model.isDemonstration ? t('card.exampleLabel', { label: name }) : undefined
                }
              >
                <AppText
                  variant="largeTitle"
                  color="heading"
                  style={styles.name}
                  testID="friend-name"
                >
                  {name}
                </AppText>
                {model.isDemonstration ? <ExampleChip label={t('card.example')} /> : null}
              </View>
              <AppText
                variant="subhead"
                color="heading"
                accessibilityLabel={
                  t('friend.gardenLabel', { name }) + ', ' + visitSummary(card, t)
                }
                testID="friend-summary"
              >
                {visitSummary(card, t)}
              </AppText>
            </View>
            <View style={styles.fill} pointerEvents="none" testID="friend-garden-room" />
            <View style={styles.sheetRoom} onLayout={onSheetLayout}>
              <GlassSurface
                appearance={chrome.appearance}
                shape="panel"
                veil={chrome.panelVeil}
                style={styles.sheet}
                testID="friend-card"
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('friend.more', { name })}
                  onPress={raiseOrLower}
                  style={({ pressed }) => [styles.grabber, pressed && styles.pressed]}
                  testID="friend-grabber"
                >
                  <View
                    style={[styles.grabberBar, { backgroundColor: skyColors.hairlineStrong }]}
                    testID="friend-grabber-bar"
                  />
                </Pressable>
                <FriendStats
                  streakDays={streakDays}
                  daysWithoutWater={
                    card.water !== null && card.water.kind === 'days-ago' ? card.water.days : null
                  }
                  level={level}
                  number={number}
                  isSideBySide={fontScale <= layout.sideBySideMaxFontScale}
                />
                <FriendsButtonPair isSideBySide={buttons.isSideBySide} testID="friend-buttons">
                  <ActionButton
                    variant="glassInk"
                    symbol={model.encouragedToday ? CHECK : HEART}
                    label={encourageLabel}
                    accessibilityLabel={
                      model.encouragedToday
                        ? t('friend.encouraged', { context: friendContext })
                        : t('friend.encourage', { name })
                    }
                    accessibilityHint={t('friend.encourageNote')}
                    onPress={actions.encourage}
                    isDone={model.encouragedToday}
                    grows
                    measureRef={heartSource}
                    onLabelLineCount={buttons.onLabelLineCount}
                    testID="friend-encourage"
                  />
                  <ActionButton
                    variant="filled"
                    symbol={BOOK}
                    // "Lire avec lui" / "Lire avec elle", or the name when they have not said; the
                    // Arabic verb ("اقرأ" / "اقرئي") follows the person who reads.
                    label={readLabel}
                    accessibilityHint={t('friend.readHint')}
                    onPress={() => openReader?.()}
                    grows
                    onLabelLineCount={buttons.onLabelLineCount}
                    testID="friend-read"
                  />
                </FriendsButtonPair>
                {refusal === null ? null : (
                  <AppText variant="footnote" color="muted" testID="friend-refusal">
                    {t(`refusals.${refusal}`)}
                  </AppText>
                )}
              </GlassSurface>
            </View>
          </AppearanceScope>
          <RisingHeart heart={{ progress: heartProgress, path: heartPath, isMotionReduced }} />
        </View>

        {/* The room of the tab bar, empty at rest: nothing readable lies behind its glass until
            the page is scrolled (D109 point 11; review of 6 December 2026, bug 10). */}
        <View
          style={{ height: area.bottom }}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="friend-tab-room"
        />

        {/* Their level and badges (D46, friendProfile.png); nothing when they hide them. */}
        {level === null ? null : (
          <View style={styles.more}>
            <FriendLevelSection
              level={level}
              gender={card.gender}
              hizbCompleted={card.hizbCompleted}
              onOpen={openBadgeGarden}
            />
          </View>
        )}

        <Card contentGap="md" style={styles.more}>
          <AppText variant="title2" color="heading">
            {t('friend.readingTitle', { context: friendContext })}
          </AppText>
          {level === null ? (
            <AppText variant="subhead" color="muted" testID="friend-level-hidden">
              {t('friend.levelHidden', { name, context: friendContext })}
            </AppText>
          ) : (
            <View>
              <FriendsRow
                label={t('friend.words')}
                value={number(level.wordsRead)}
                testID="friend-words"
              />
              <FriendsSeparator />
              <FriendsRow
                label={t('friend.hasanat')}
                value={number(level.hasanatEstimate)}
                testID="friend-hasanat"
              />
            </View>
          )}
          {level === null ? null : (
            <AppText variant="footnote" color="muted">
              {t('friend.hasanatNote')}
            </AppText>
          )}
        </Card>

        {renderOptions === undefined ? (
          <Card contentGap="md" style={[styles.more, styles.manage]}>
            {menu.items.map((item) => (
              <ActionButton
                key={item.label}
                variant={item.isDestructive ? 'destructive' : 'plain'}
                fullWidth={false}
                label={item.label}
                onPress={item.onPress}
                testID={item.testID}
              />
            ))}
          </Card>
        ) : null}
      </ScrollView>
      {/* Under the tab bar only, never over the card at rest: the height of the bar's room. */}
      <EdgeVeil bar="tabBar" color={skyFoot} height={area.bottom} testID="friend-tab-veil" />
      {renderOptions?.(menu)}
    </View>
  );
}

/**
 * How the friend's garden lives on their page: under the sky of the hour, whole, as an island in
 * the room between the title and the card (audit A to Z, 46: the close-up of the home cut it on
 * three sides by chance; D109), with no growth and no life of its own (no birds, no petals: it is
 * someone else's garden, seen). Where the fountain stands is told to the heart that rises to it.
 */
export function friendGardenLiving(
  sky: SkyState,
  room: StageRoom | null,
  onFountain: (point: { x: number; y: number } | null) => void,
): LivingGarden {
  return {
    sky,
    life: gardenLifeOf([], { isLowPower: false, isMotionReduced: true }),
    room,
    framing: 'island',
    growthRing: 'hidden',
    // D162: the page scrolls under the garden; the check reads this garden, not the home's.
    ownsVerticalDrag: false,
    restHandle: 'friend-garden-rest',
    onAnchors: (anchors) =>
      onFountain(anchors === null || !anchors.centre.isInFront ? null : anchors.centre),
  };
}

/**
 * The friend's garden, full under the sky of the hour (ui-award `friend`, D94): the living garden
 * of the home, in the style of the friend's level (D46). A friend who hides their level shows the
 * first garden: the style would tell the level.
 *
 * D162 (the owner's report of 14 December 2026): always the friend's own garden, never the first
 * one in its place. Its 3D model alone is fetched (about 6 MB, src/data/garden-art), and until it
 * is there the room says that it is coming; if it cannot come, it says so and offers to try again.
 * The garden turns under a sideways drag and zooms under a pinch; a vertical drag scrolls the page.
 */
function FriendGarden({
  state,
  level,
  name,
  appearance,
  isFocused,
  sky,
  room,
  onFountain,
}: {
  state: GardenState;
  level: number | null;
  name: string;
  appearance: 'light' | 'dark';
  isFocused: boolean;
  sky: SkyState;
  room: StageRoom | null;
  onFountain: (point: { x: number; y: number } | null) => void;
}) {
  const garden = useGardenArt(level === null ? null : styleOfLevel(level), { need: 'model' });
  const living = useMemo<LivingGarden>(
    () => friendGardenLiving(sky, room, onFountain),
    [sky, room, onFountain],
  );
  useFriendGardenCheck(level, garden);
  const roomStyle =
    room === null ? StyleSheet.absoluteFill : { top: room.top, height: room.bottom - room.top };
  if (garden.art === null) {
    return (
      <AppearanceScope appearance={appearance}>
        <View style={[styles.waitingRoom, roomStyle]} pointerEvents="box-none">
          <GardenWaiting
            state={garden.status}
            ownerName={name}
            onRetry={garden.status === 'unavailable' ? garden.retry : undefined}
            testID="friend-garden-waiting"
          />
        </View>
      </AppearanceScope>
    );
  }
  return (
    <GardenView3D
      state={state}
      isActive={isFocused}
      hintPlacement="none"
      art={garden.art}
      // Its model is there, its pictures not (they are not fetched for a friend's page): until
      // the 3D garden has drawn, the room says it is coming, as before the model.
      still={
        garden.hasPictures ? undefined : (
          <AppearanceScope appearance={appearance}>
            <View style={[styles.waitingRoom, roomStyle]}>
              <GardenWaiting state="loading" ownerName={name} testID="friend-garden-still" />
            </View>
          </AppearanceScope>
        )
      }
      living={living}
      testID="friend-garden-3d"
    />
  );
}

/**
 * CHECK BUILD ONLY (D162): what the iOS check reads before it photographs a friend's page. The
 * page is calm once the friend's own garden is there (its art, not a stand-in); the line says what
 * the garden was waiting for and how long, for a picture taken too early. Nothing is kept in the
 * app people have (`publishHandle`).
 */
function useFriendGardenCheck(level: number | null, garden: StyleArt): void {
  const [since] = useState(() => Date.now());
  // D163: the page starts no download of a whole pack (its badges are thumbnails of the app).
  const [packsAtOpen] = useState(gardenPackDownloadsStarted);
  const state = useRef({
    level,
    status: garden.status,
    readyAt: null as number | null,
    hasPictures: false,
  });
  useEffect(() => {
    const was = state.current;
    state.current = {
      level,
      status: garden.status,
      hasPictures: garden.status === 'ready' && garden.hasPictures,
      readyAt: garden.status !== 'ready' ? null : (was.readyAt ?? Date.now() - since),
    };
  });
  useEffect(() => publishHandle('friend-rest', () => state.current.status === 'ready'), []);
  useEffect(
    () =>
      publishHandle('friend-garden-state', {
        describe: () => {
          const now = state.current;
          const art = now.status !== 'ready' ? now.status : now.hasPictures ? 'pictures' : 'model';
          const ready = now.readyAt === null ? 'not-yet' : `${now.readyAt}ms`;
          const packs = gardenPackDownloadsStarted() - packsAtOpen;
          return `friend-garden level=${now.level ?? 'hidden'} art=${art} art-ready=${ready} page-open=${Date.now() - since}ms packs-started=${packs}`;
        },
      }),
    [since, packsAtOpen],
  );
}

/** One figure of the card; `value` null when the figure is said in words alone. */
interface Figure {
  readonly id: string;
  readonly value: string | null;
  readonly spoken: string;
  readonly label: string;
  readonly isWhole: boolean;
}

/**
 * The three figures of the card, side by side on the page's cream (maquettes 2026-11-26,
 * "friend"): the days in a row, the verses read, the level. Each is one element for VoiceOver,
 * its name then its value; a figure the friend does not share is left out, and the row with it
 * when none is shared. At large text sizes the figures stack, each on its own line
 * (typography.md › Supporting Dynamic Type).
 */
function FriendStats({
  streakDays,
  daysWithoutWater,
  level,
  number,
  isSideBySide,
}: {
  streakDays: number | null;
  /** Days since the friend last watered; null when they watered today or never. */
  daysWithoutWater: number | null;
  level: { readonly level: number; readonly versesRead: number } | null;
  number: (value: number) => string;
  isSideBySide: boolean;
}) {
  const { t } = useGenderedTranslation('friends');
  const colors = useColors();
  // A streak at zero is never shown (D90): the state in its short form, « 4 jours sans eau »,
  // takes its place; with no days to count (never watered), the words « Pas encore arrosé » alone,
  // in the cell's place, so the row keeps its three figures (owner's choice, D97).
  const figures: readonly (Figure | null)[] = [
    streakDays === null
      ? null
      : streakDays === 0
        ? daysWithoutWater === null
          ? {
              id: 'friend-streak',
              value: null,
              spoken: t('friend.notWatered'),
              label: t('friend.notWatered'),
              isWhole: true,
            }
          : {
              id: 'friend-streak',
              value: number(daysWithoutWater),
              spoken: t('row.dryShort', { count: daysWithoutWater }),
              label: t('friend.withoutWater', { count: daysWithoutWater }),
              isWhole: true,
            }
        : {
            id: 'friend-streak',
            value: t('friend.streakShort', { count: streakDays }),
            spoken: t('friend.streakValue', { count: streakDays }),
            label: t('friend.streak'),
            isWhole: false,
          },
    level === null
      ? null
      : {
          id: 'friend-verses',
          value: number(level.versesRead),
          spoken: number(level.versesRead),
          label: t('friend.verses'),
          isWhole: false,
        },
    level === null
      ? null
      : {
          id: 'friend-level',
          value: number(level.level),
          spoken: number(level.level),
          label: t('friend.level'),
          isWhole: false,
        },
  ];
  const shown = figures.filter((figure) => figure !== null);
  if (shown.length === 0) return null;
  return (
    <View
      // Nothing here is pressed: the grabber's room above reaches under the figures (D109).
      pointerEvents="none"
      style={[styles.stats, isSideBySide ? styles.statsRow : styles.statsColumn]}
      testID="friend-stats"
    >
      {shown.map((figure, index) => (
        <View
          key={figure.id}
          accessible
          accessibilityLabel={figure.isWhole ? figure.spoken : `${figure.label}, ${figure.spoken}`}
          style={[
            styles.stat,
            figure.value === null ? styles.statWords : null,
            index === 0
              ? null
              : isSideBySide
                ? { borderStartWidth: layout.outlineWidth, borderColor: colors.divider }
                : { borderTopWidth: layout.outlineWidth, borderColor: colors.divider },
          ]}
          testID={figure.id}
        >
          {figure.value === null ? (
            <AppText variant="subhead" color="heading" align="center">
              {figure.label}
            </AppText>
          ) : (
            <>
              <AppText variant="title2" color="heading" align="center">
                {figure.value}
              </AppText>
              <AppText variant="footnote" color="muted" align="center">
                {figure.label}
              </AppText>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  grow: { flexGrow: 1, flexBasis: 0 },
  content: { flexGrow: 1, paddingBottom: spacing.xl, gap: spacing.md },
  firstScreen: { justifyContent: 'space-between' },
  // Under the bar: the name, « Exemple » beside it, the line of the garden (`.head`, D109).
  head: {
    alignItems: 'stretch',
    gap: spacing.xs / 2,
    paddingTop: spacing.sm,
    paddingHorizontal: layout.screenMargin,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.sm },
  name: { flexShrink: 1 },
  hiddenRoom: { flex: 1, justifyContent: 'center' },
  // Where the garden would stand: between the title and the card (D162).
  waitingRoom: { position: 'absolute', start: 0, end: 0 },
  hiddenGarden: {
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
    marginHorizontal: layout.screenMargin,
  },
  // 16 points from the sides, just above the tab bar (`.fpanel`).
  sheetRoom: {
    paddingHorizontal: spacing.md,
    paddingBottom: layout.controlGap,
  },
  // The grabber's room is the sheet's top: 44 points to press, its bar near the top edge.
  sheet: {
    paddingTop: spacing.none,
    paddingHorizontal: spacing.md - spacing.xs / 2,
    paddingBottom: spacing.md - spacing.xs / 2,
    gap: spacing.md - spacing.xs / 2,
  },
  stats: { paddingVertical: spacing.xs },
  statsRow: { flexDirection: 'row' },
  statsColumn: { flexDirection: 'column', paddingVertical: spacing.none },
  stat: { flex: 1, paddingHorizontal: spacing.xs, paddingVertical: spacing.xs / 2 },
  statWords: { justifyContent: 'center' },
  more: { marginHorizontal: layout.screenMargin },
  // 44 points to press (accessibility.md › Mobility), its bar 10 points under the sheet's edge
  // (`.grab`); the figures rise into the lower part of that room, and let its touches through.
  grabber: {
    minHeight: layout.touchTarget,
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingTop: GRABBER_TOP,
    marginBottom: -(layout.touchTarget - GRABBER_TOP - pieceSizes.grabberHeight),
  },
  grabberBar: {
    width: pieceSizes.grabberWidth,
    height: pieceSizes.grabberHeight,
    borderRadius: radius.full,
  },
  pressed: { opacity: stateOpacity.pressed },
  manage: { gap: spacing.none, paddingVertical: spacing.sm },
});
