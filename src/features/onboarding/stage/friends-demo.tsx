import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import {
  AppText,
  Avatar,
  GlassSurface,
  Icon,
  getWritingDirection,
  glassVeilMinimum,
  introV2Shapes as V,
  radius,
  spacing,
  useAppearance,
  useColorValues,
  ProgressThread,
} from '@/ui';

import { INTRO_V2_MOTION } from '../config';
import { gardenToCome } from '../gardens-to-come';
import { introBase, introWater } from '../intro-pictures';
import { friendsLayout, type PlacedPicture } from '../stage-layout';
import { clamp, presence } from '../story-math';
import { IntroPicture } from './intro-picture';
import { PhysicalPlace } from './physical-place';
import { isNear, type StageProps } from './stage-props';
import { RELEASE_AFTER_MS, useLingering } from './steady-layers';

/**
 * The two gardens of the page (D81): yours, a level-1 garden of the introduction's own set, and
 * Mostapha's, a garden of a later level (he is further along: the seven gardens again). Each with
 * its run of days. Their pictures: three image views (six before D81).
 */
export const FRIENDS = [
  { name: 'you', avatar: 'self', base: 'h38-f0', water: 'h38-f0-w2', streak: 12 },
  { name: 'first', avatar: 0, level: 3, streak: 21 },
] as const;

/** The group's week of the demonstration: who read the most, your row marked. */
const WEEK = [
  { name: 'first', avatar: 0, pages: 41 },
  { name: 'you', avatar: 'self', pages: 23 },
  { name: 'second', avatar: 2, pages: 18 },
] as const;

/** Until the card and a chip are measured. */
const CARD_ESTIMATE = 190;
const CHIP_ESTIMATE = 40;

/**
 * « Lis avec tes proches. » (D81; présentation v2, page 8): your garden and a friend's side by side
 * under the golden hour, each with its run of days (« 12 jours de suite »), the friend's with the
 * heart of an encouragement; under them, the group's week, who read the most, your row marked and
 * the card marked « Exemple » as in the Proches tab. No word « défi »: it shows. Decorative: the
 * page describes it in words (`scenes.friends`).
 */
export function FriendsDemo({
  flowPage,
  ...stage
}: StageProps & {
  /**
   * Its page among the pages one turns: « Lire pour un défunt » and « Tu lis l'arabe ? » stand at
   * the same place of the story and cover it with their own sky; it is gone once they are shown.
   */
  flowPage: number;
}) {
  const { position, pager, layout, marks, pageIndex, reducedMotion } = stage;
  const { t } = useTranslation('onboarding');
  const appearance = useAppearance();
  const isRightToLeft = getWritingDirection() === 'rtl';
  const [cardHeight, setCardHeight] = useState(CARD_ESTIMATE);
  const [chipHeight, setChipHeight] = useState(CHIP_ESTIMATE);
  const place = friendsLayout(layout, cardHeight, chipHeight, isRightToLeft);
  const whole = useAnimatedStyle(() => ({
    opacity: presence(position.get(), marks.friends) * clamp(1 - Math.abs(pager.get() - flowPage)),
  }));
  // Its parent keeps it a moment once its page is left (D69): so does it.
  const isMounted = useLingering(isNear(pageIndex, marks.friends), RELEASE_AFTER_MS);
  if (!isMounted) return null;
  const name = (key: string) => (key === 'you' ? t('friends.you') : t(`friends.names.${key}`));
  const onChip = (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    if (height !== chipHeight) setChipHeight(height);
  };
  const onCard = (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    if (height !== cardHeight) setCardHeight(height);
  };
  const [you, other] = FRIENDS;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, whole]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="onboarding-friends"
    >
      <Garden box={place.you} stageWidth={layout.width} testID="onboarding-friend-garden-you">
        <YourGarden base={you.base} water={you.water} />
      </Garden>
      <Garden box={place.other} stageWidth={layout.width} testID="onboarding-friend-garden-other">
        <IntroPicture asset={gardenToCome(other.level)} />
      </Garden>
      <Chip
        appearance={appearance}
        centre={place.you.left + place.you.width / 2}
        top={place.youChipTop}
        width={layout.width}
        initial={name(you.name).charAt(0)}
        avatar={you.avatar}
        name={name(you.name)}
        line={t('friends.streak', { count: you.streak })}
        onLayout={onChip}
        testID="onboarding-friend-chip-you"
      />
      <Chip
        appearance={appearance}
        centre={place.other.left + place.other.width / 2}
        top={place.otherChipTop}
        width={layout.width}
        initial={name(other.name).charAt(0)}
        avatar={other.avatar}
        name={name(other.name)}
        line={t('friends.streak', { count: other.streak })}
        hasHeart
        testID="onboarding-friend-chip-other"
      />
      <View
        style={[styles.week, { bottom: layout.height - place.weekBottom }]}
        onLayout={onCard}
        testID="onboarding-friends-week"
      >
        <GlassSurface
          appearance={appearance}
          shape="card"
          veil={glassVeilMinimum.panel[appearance]}
          style={styles.weekCard}
        >
          <View style={styles.weekHead}>
            <AppText variant="subheadEmphasized" color="heading" style={styles.grow}>
              {t('friends.week')}
            </AppText>
            <ExampleMark label={t('friends.example')} />
          </View>
          {WEEK.map((row, index) => (
            <WeekRow
              key={row.name}
              index={index}
              position={position}
              friends={marks.friends}
              reducedMotion={reducedMotion}
              initial={name(row.name).charAt(0)}
              avatar={row.avatar}
              name={name(row.name)}
              pages={t('friends.pages', { count: row.pages })}
              share={row.pages / (WEEK[0]?.pages ?? row.pages)}
              isYou={row.name === 'you'}
            />
          ))}
        </GlassSurface>
      </View>
    </Animated.View>
  );
}

/** A garden where the layout puts it, mirrored once in right to left (`PhysicalPlace`, D122). */
function Garden({
  box,
  stageWidth,
  testID,
  children,
}: {
  box: PlacedPicture;
  stageWidth: number;
  testID: string;
  children: React.ReactNode;
}) {
  return (
    <PhysicalPlace
      centre={box.left + box.width / 2}
      top={box.top}
      height={box.height}
      stageWidth={stageWidth}
      testID={testID}
    >
      <View style={{ width: box.width, height: box.height }} testID={testID}>
        {children}
      </View>
    </PhysicalPlace>
  );
}

function YourGarden({ base, water }: { base: string; water: string }) {
  // At the introduction's size (D66).
  const dry = introBase(base);
  const wet = introWater(water);
  return (
    <>
      {dry === undefined ? null : <IntroPicture asset={dry} />}
      {wet === undefined ? null : <IntroPicture asset={wet} />}
    </>
  );
}

/** A garden's chip: on glass, its avatar, the name, the run of days (`.in-fr`). */
function Chip({
  appearance,
  centre,
  top,
  width,
  initial,
  avatar,
  name,
  line,
  hasHeart = false,
  onLayout,
  testID,
}: {
  appearance: 'light' | 'dark';
  centre: number;
  top: number;
  width: number;
  initial: string;
  avatar: 'self' | number;
  name: string;
  line: string;
  hasHeart?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
  testID?: string;
}) {
  const values = useColorValues();
  // Centred under its garden, placed as the garden is (`PhysicalPlace`, D122).
  return (
    <PhysicalPlace centre={centre} top={top} stageWidth={width} testID={testID}>
      <View onLayout={onLayout}>
        <GlassSurface
          appearance={appearance}
          shape="capsule"
          veil={glassVeilMinimum.chip[appearance]}
        >
          <View style={styles.chip}>
            <Avatar content={{ initial }} color={avatar} size="small" />
            <View>
              <AppText variant="footnoteEmphasized" color="heading" numberOfLines={1}>
                {name}
              </AppText>
              <AppText variant="caption" color="muted" numberOfLines={1}>
                {line}
              </AppText>
            </View>
            {hasHeart ? (
              <Icon
                symbol={{ ios: 'heart.fill', android: 'favorite' }}
                tint={values.heart}
                textStyle="footnote"
              />
            ) : null}
          </View>
        </GlassSurface>
      </View>
    </PhysicalPlace>
  );
}

/** « Exemple », as the Proches tab marks its demonstration. */
function ExampleMark({ label }: { label: string }) {
  const values = useColorValues();
  return (
    <View style={[styles.example, { backgroundColor: values.glassWell }]}>
      <AppText variant="caption" color="muted">
        {label}
      </AppText>
    </View>
  );
}

/** A row of the week: the rank, the avatar, the name, the pages, and the pages as water. */
function WeekRow({
  index,
  position,
  friends,
  reducedMotion,
  initial,
  avatar,
  name,
  pages,
  share,
  isYou,
}: {
  index: number;
  position: SharedValue<number>;
  friends: number;
  reducedMotion: boolean;
  initial: string;
  avatar: 'self' | number;
  name: string;
  pages: string;
  share: number;
  isYou: boolean;
}) {
  const values = useColorValues();
  const m = INTRO_V2_MOTION;
  // The rows rise one after the other as the page comes (`v2row`); with Reduce Motion, they stay.
  const rise = useAnimatedStyle(() => {
    if (reducedMotion) return { transform: [{ translateY: 0 }] };
    const shown = clamp(presence(position.get(), friends) * 1.4 - index * 0.15);
    return { transform: [{ translateY: (1 - shown) * m.rowRise }] };
  });
  return (
    <Animated.View
      style={[styles.row, isYou && { backgroundColor: values.glassWell }, rise]}
      testID={isYou ? 'onboarding-friends-week-you' : undefined}
    >
      <AppText variant="footnoteEmphasized" color="muted" align="center" style={styles.rank}>
        {String(index + 1)}
      </AppText>
      <Avatar content={{ initial }} color={avatar} size="small" />
      <View style={styles.rowText}>
        <View style={styles.rowTop}>
          <AppText
            variant="subheadEmphasized"
            color="heading"
            numberOfLines={1}
            style={styles.grow}
          >
            {name}
          </AppText>
          <AppText variant="footnote" color="muted">
            {pages}
          </AppText>
        </View>
        <ProgressThread
          value={{ kind: 'continuous', progress: share }}
          accessibilityLabel={name}
          accessibilityValue={pages}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
    paddingVertical: spacing.s1,
    paddingStart: spacing.s1,
    paddingEnd: spacing.s3,
  },
  week: { position: 'absolute', start: spacing.s5, end: spacing.s5 },
  weekCard: {
    paddingTop: V.weekPaddingTop,
    paddingHorizontal: V.weekPaddingHorizontal,
    paddingBottom: V.weekPaddingBottom,
  },
  weekHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.s1,
    paddingBottom: spacing.s1,
  },
  grow: { flex: 1, minWidth: 0 },
  example: {
    paddingHorizontal: spacing.s2,
    paddingVertical: spacing.s1 / 2,
    borderRadius: radius.s,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: V.weekRowGap,
    minHeight: V.weekRow,
    paddingVertical: spacing.s1,
    paddingHorizontal: spacing.s1,
    borderRadius: radius.s,
  },
  rank: { width: V.weekRankWidth },
  rowText: { flex: 1, minWidth: 0, gap: spacing.s1 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.s2 },
});
