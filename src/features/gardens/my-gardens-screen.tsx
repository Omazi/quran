import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { GardenState } from '@/domain/garden';
import { levelPath, type LevelStep, type Progression } from '@/domain/levels';
import { HIZB_COUNT } from '@/domain/quran';
import { GARDEN_PICTURE_ASPECT_RATIO, previewGardenState } from '@/features/garden';
import {
  ActionButton,
  AppearanceScope,
  AppText,
  colorValuesFor,
  getWritingDirection,
  Icon,
  layout,
  PathThread,
  pieceSizes,
  ProgressThread,
  radius,
  spacing,
  useColors,
  useElevation,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';

import { formatBadgeDate } from './format';
import { CARD_GRADIENT, cardSkyOf } from './garden-cards';
import { cardWordsWidth, pathMarksOf } from './garden-path';
import { GardenThumb } from './garden-thumb';
import { currentGardenOf } from './gardens-model';
import { SHARE_SYMBOL, useBadgeShare, type BadgeShare } from './share';

/** The words of a card at 78 % (its number) and 86 % (its line). */
const CARD_INK = { quiet: 0.78, soft: 0.86 } as const;

/**
 * The sky of a card runs across it, from the corner of its words (the top of the sky) to the
 * corner of its garden (the foot of the sky), as the award mockup draws the seven hours (`gardens.jpg`:
 * 120 degrees). Mirrored in Arabic, where the words start on the right.
 */
function cardSkyAngle(): number {
  const { skyAngle } = pieceSizes.gardenCard;
  return getWritingDirection() === 'rtl' ? skyAngle.rightToLeft : skyAngle.leftToRight;
}

const LOCK_SYMBOL: IconSymbol = { ios: 'lock', android: 'lock' };

const COMPLETE_GARDEN = previewGardenState({ hizbCompleted: HIZB_COUNT });
const BARE_EARTH = previewGardenState({ hizbCompleted: 0 });

export interface MyGardensScreenProps {
  progression: Progression | null;
  /** The garden on display, as the home screen computes it: the current step shows it live. */
  garden: GardenState | null;
  /** The name of the person's account, if any: offered for a shared picture, never put there unasked. */
  displayName?: string | null;
}

/**
 * "Mes jardins", v3 (award review, approved by the owner on 28 November 2026), as the A-to-Z audit
 * redrew it (board `10-mes-jardins`, approved on 4 December 2026; D109): a path, the seven gardens
 * on one screen (audit 63: five identical cards of mist showed two gardens and a half). The fil
 * d'eau links them at the leading side (`PathThread`, D88): gold for a khatma completed, water for
 * the one in progress. The gardens earned and growing keep their card under the sky of their hour
 * (`GardenCard`), « Partager » inside it (audit 62); the gardens to come are rows, each with the sky
 * of its hour, how to reach it and a padlock, their names still secret (D46; `AheadRow`). One scroll
 * view; each garden is one element for VoiceOver.
 */
export function MyGardensScreen({ progression, garden, displayName = null }: MyGardensScreenProps) {
  const { t } = useTranslation('gardens');
  const sharing = useBadgeShare({ displayName });
  const colors = useColors();
  const insets = useSafeInsets();
  const steps = useMemo(() => (progression === null ? [] : levelPath(progression)), [progression]);
  const marks = useMemo(() => (steps.length === 0 ? [] : pathMarksOf(steps)), [steps]);
  const ownsInsets = Platform.OS !== 'ios';
  return (
    <ScrollView
      style={{ backgroundColor: colors.canvas }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[
        styles.content,
        ownsInsets ? { paddingTop: insets.top, paddingBottom: insets.bottom } : null,
      ]}
      testID="my-gardens"
    >
      <View style={styles.header}>
        <AppText variant="largeTitle" color="heading">
          {t('path.title')}
        </AppText>
        <AppText variant="body" color="muted">
          {t('path.subtitle')}
        </AppText>
      </View>
      <View style={styles.path}>
        {steps.map((step, index) => {
          const mark = marks[index];
          const isLast = index === steps.length - 1;
          const gap = step.status === 'locked' ? gardenPath.rowGap : gardenPath.cardGap;
          return (
            <View
              key={step.level}
              style={[styles.step, isLast ? null : { marginBottom: gap }]}
              testID={`my-gardens-step-${step.level}`}
            >
              {mark === undefined ? null : (
                <PathThread
                  node={mark.node}
                  above={mark.above}
                  below={mark.below}
                  gapBelow={isLast ? 0 : gap}
                  testID={`my-gardens-node-${step.level}-${mark.node}`}
                />
              )}
              <View style={styles.stepBody}>
                {step.status === 'locked' ? (
                  <AheadRow step={step} />
                ) : (
                  <GardenCard
                    step={step}
                    progression={progression}
                    garden={garden}
                    sharing={sharing}
                  />
                )}
              </View>
            </View>
          );
        })}
      </View>
      {progression !== null && progression.level === progression.maxLevel ? (
        <AppText variant="footnote" color="muted" style={styles.note} testID="my-gardens-last">
          {t('path.lastLevel')}
        </AppText>
      ) : null}
      {/* Off screen while a share runs, nothing otherwise; inside the scroll view so that the
          screen's own structure (the system's insets under the bars) stays as it is. */}
      {sharing.host}
    </ScrollView>
  );
}

/**
 * A garden earned or growing (v3 card, D109 size): a card under the sky of its own hour, from the
 * dawn (garden 1) to the night (garden 7). An earned garden shows itself whole, « Partager » in its
 * card (audit 62: the button floated alone between two cards); the garden in progress shows itself
 * as it grows, « Jardin 2 · en cours », with its fil d'eau. The words never lie on the picture: they
 * keep to their column, and a veil lies under them only where the sky of the hour needs it
 * (accessibility.md › Vision). The card is one element for VoiceOver; its button is its own,
 * beside it in the tree and over its corner on screen (voiceover.md › Navigation).
 */
function GardenCard({
  step,
  progression,
  garden,
  sharing,
}: {
  step: LevelStep;
  progression: Progression | null;
  garden: GardenState | null;
  sharing: BadgeShare;
}) {
  const { t, i18n } = useTranslation('gardens');
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const sky = cardSkyOf(step.level, {
    dark: colorValuesFor('light').heading,
    light: colorValuesFor('dark').heading,
  });
  const level = t('card.level', { level: step.level });
  const isCurrent = step.status === 'current';
  const name = step.styleId === null ? level : t(`styles.${step.styleId}`);
  let detail: string;
  if (step.status === 'completed' && step.khatm !== null && step.completedOn !== null) {
    detail = t('card.completed', {
      khatm: step.khatm,
      // The date stays on one line: never a year alone at the end (POLISH-CHECKLIST, rule 9).
      date: formatBadgeDate(step.completedOn, i18n.language).replace(/ /g, '\u00a0'),
    });
  } else if (isCurrent && progression !== null) {
    detail = progression.hasStarted
      ? t('card.hizb', { count: progression.hizbCompleted })
      : t('path.currentNotStarted');
  } else {
    detail = t('card.after', { ordinal: t(`ordinal.${step.level - 1}`) });
  }
  const label = t('card.label', {
    level,
    name,
    detail: step.status === 'completed' ? `${t('path.doneLabel')}, ${detail}` : detail,
  });
  const currentState = progression === null ? BARE_EARTH : currentGardenOf(progression, garden);
  const earned =
    step.status === 'completed' && step.khatm !== null
      ? progression?.completed.find((khatma) => khatma.khatm === step.khatm)
      : undefined;
  return (
    <View testID={`my-gardens-level-${step.level}`}>
      <View
        accessible
        accessibilityLabel={label}
        style={[
          styles.card,
          earned === undefined ? styles.cardGrowing : styles.cardEarned,
          {
            backgroundColor: sky.low,
            backgroundImage: `linear-gradient(${cardSkyAngle()}deg, ${sky.top} 0%, ${sky.mid} ${CARD_GRADIENT.midStop * 100}%, ${sky.low} 100%)`,
            borderColor: isCurrent ? colors.skyCardRimCurrent : colors.skyCardRim,
          },
        ]}
      >
        {step.styleId === null ? null : (
          <GardenThumb
            styleId={step.styleId}
            state={step.status === 'completed' ? COMPLETE_GARDEN : currentState}
            style={isCurrent ? styles.growingPicture : styles.earnedPicture}
            // The person's own gardens, 172 and 230 points wide: their packs' full pictures
            // when they are on the phone, the thumbnails of the app until then (D163).
            prefersPack
          />
        )}
        {sky.veilOpacity === 0 ? null : (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: `linear-gradient(180deg, ${withAlpha(sky.veil, sky.veilOpacity)} 0%, ${withAlpha(sky.veil, sky.veilOpacity)} ${CARD_GRADIENT.midStop * 100}%, ${withAlpha(sky.veil, 0)} 100%)`,
              },
            ]}
          />
        )}
        <AppearanceScope appearance={sky.appearance}>
          <View
            style={[styles.words, { maxWidth: cardWordsWidth(windowWidth) }]}
            testID={`my-gardens-level-${step.level}-words`}
          >
            <AppText variant="footnote" color="heading" style={styles.quiet}>
              {isCurrent ? t('card.levelCurrent', { level: step.level }) : level}
            </AppText>
            <AppText variant="title2" color="heading">
              {name}
            </AppText>
            <AppText variant="subhead" color="heading" style={styles.soft}>
              {detail}
            </AppText>
          </View>
        </AppearanceScope>
        {isCurrent && progression !== null ? (
          // The fil d'eau of the garden in progress (ui-award `gardens.jpg`, D88): its hizb, the
          // card's words say how many.
          <ProgressThread
            value={{ kind: 'counted', reached: progression.hizbCompleted, total: HIZB_COUNT }}
            weight="thin"
            isGoldWhenComplete={false}
            accessibilityLabel={name}
            accessibilityValue={detail}
            style={styles.thread}
            testID={`my-gardens-level-${step.level}-thread`}
          />
        ) : null}
      </View>
      {earned === undefined ? null : (
        <View style={styles.share}>
          <AppearanceScope appearance={sky.appearance}>
            <ActionButton
              variant="glassInk"
              isCompact
              fullWidth={false}
              symbol={SHARE_SYMBOL}
              accessibilityLabel={t('share.buttonLabel', { khatm: earned.khatm })}
              onPress={() =>
                sharing.share({
                  khatm: earned.khatm,
                  styleId: earned.styleId,
                  completedOn: earned.completedOn,
                  days: earned.daysTaken,
                })
              }
              disabled={sharing.isBusy}
              testID={`my-gardens-share-${earned.khatm}`}
            />
          </AppearanceScope>
        </View>
      )}
    </View>
  );
}

/**
 * A garden to come, as a row (board `10-mes-jardins`, D109): a swatch of the sky of its hour, its
 * number, how to reach it (« Après ta deuxième khatma »), and a padlock at the trailing end. The
 * padlock comes back (v3 had none) with the approved board: the row no longer shows a garden in the
 * mist, and the symbol says at a glance that it waits (sf-symbols.md: a symbol known by its
 * silhouette); the words say how to open it (ux-writing: say what will come and how). Its name
 * stays secret (D46). One element for VoiceOver.
 */
function AheadRow({ step }: { step: LevelStep }) {
  const { t } = useTranslation('gardens');
  const colors = useColors();
  const shadow = useElevation('card');
  const sky = cardSkyOf(step.level, {
    dark: colorValuesFor('light').heading,
    light: colorValuesFor('dark').heading,
  });
  const ordinal = t(`ordinal.${step.level - 1}`);
  const level = t('card.level', { level: step.level });
  return (
    <View
      accessible
      accessibilityLabel={t('card.secretLabel', { level: step.level, ordinal })}
      style={[styles.row, { backgroundColor: colors.card, boxShadow: shadow }]}
      testID={`my-gardens-level-${step.level}`}
    >
      <View
        style={[
          styles.swatch,
          {
            // A hairline keeps the night's swatch apart from a dark row (garden 7 at night).
            borderColor: colors.hairlineStrong,
            backgroundColor: sky.low,
            backgroundImage: `linear-gradient(180deg, ${sky.top} 0%, ${sky.mid} ${CARD_GRADIENT.midStop * 100}%, ${sky.low} 100%)`,
          },
        ]}
      />
      <View style={styles.rowWords}>
        <AppText variant="headline" color="heading">
          {level}
        </AppText>
        <AppText variant="footnote" color="muted">
          {t('card.after', { ordinal })}
        </AppText>
      </View>
      <Icon
        symbol={LOCK_SYMBOL}
        textStyle="subhead"
        color="inkFaint"
        testID={`my-gardens-level-${step.level}-lock`}
      />
    </View>
  );
}

/** A colour with an opacity, for a gradient stop. */
function withAlpha(hex: string, alpha: number): string {
  const byte = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
  return `${hex}${byte.toString(16).padStart(2, '0')}`;
}

const { gardenPath } = pieceSizes;

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl },
  header: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    rowGap: spacing.xs,
  },
  path: { paddingHorizontal: layout.screenMargin },
  step: { flexDirection: 'row', alignItems: 'stretch' },
  stepBody: { flex: 1 },
  // At least the board's height; taller when the words grow (Dynamic Type), never cut.
  card: {
    minHeight: gardenPath.cardHeight,
    paddingTop: gardenPath.cardTop,
    paddingStart: gardenPath.cardInset,
    borderRadius: radius.gardenCard,
    borderWidth: layout.outlineWidth,
    overflow: 'hidden',
  },
  // Room under the words for « Partager », or for the fil d'eau of the garden in progress.
  cardEarned: { paddingBottom: gardenPath.shareInset * 2 + layout.touchTarget },
  cardGrowing: {
    paddingBottom: gardenPath.cardInset * 2 + pieceSizes.thread.thinThickness,
  },
  earnedPicture: {
    position: 'absolute',
    end: gardenPath.earnedPictureEnd,
    top: gardenPath.earnedPictureTop,
    width: gardenPath.earnedPicture,
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
  },
  growingPicture: {
    position: 'absolute',
    end: gardenPath.growingPictureEnd,
    top: gardenPath.growingPictureTop,
    width: gardenPath.growingPicture,
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
  },
  words: { rowGap: spacing.xs / 4 },
  quiet: { opacity: CARD_INK.quiet },
  soft: { opacity: CARD_INK.soft },
  thread: {
    position: 'absolute',
    start: gardenPath.cardInset,
    bottom: gardenPath.cardInset,
    width: gardenPath.bar,
  },
  share: {
    position: 'absolute',
    start: gardenPath.shareInset,
    bottom: gardenPath.shareInset,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.md - spacing.xs,
    minHeight: gardenPath.rowHeight,
    paddingVertical: spacing.sm,
    paddingStart: spacing.sm,
    paddingEnd: spacing.md,
    borderRadius: radius.m,
  },
  swatch: {
    width: gardenPath.swatch,
    height: gardenPath.swatch,
    borderRadius: gardenPath.swatchRadius,
    borderWidth: layout.outlineWidth,
  },
  rowWords: { flex: 1, rowGap: spacing.xs / 4 },
  note: { paddingHorizontal: layout.screenMargin, paddingTop: spacing.lg },
});
