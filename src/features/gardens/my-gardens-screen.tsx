import { Image } from 'expo-image';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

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
  layout,
  pieceSizes,
  ProgressThread,
  radius,
  spacing,
  useColors,
  useSafeInsets,
} from '@/ui';

import { formatBadgeDate } from './format';
import { CARD_GRADIENT, cardSkyOf } from './garden-cards';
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
 * "Mes jardins", v3 (award review, approved by the owner on 28 November 2026): the seven gardens
 * from the dawn to the night, one card each under the sky of its hour (`GardenCard`). The names
 * of the gardens to come stay secret (D46); their shape shows in the mist. One scroll view; each
 * card is one element for VoiceOver.
 */
export function MyGardensScreen({ progression, garden, displayName = null }: MyGardensScreenProps) {
  const { t } = useTranslation('gardens');
  const sharing = useBadgeShare({ displayName });
  const colors = useColors();
  const insets = useSafeInsets();
  const steps = useMemo(() => (progression === null ? [] : levelPath(progression)), [progression]);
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
      <View style={styles.cards}>
        {steps.map((step) => (
          <GardenCard
            key={step.level}
            step={step}
            progression={progression}
            garden={garden}
            sharing={sharing}
          />
        ))}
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

/** The gardens to come, washed out once into the mist (assets/images/garden/NOTICE.txt). */
const MIST_PICTURES: Readonly<Record<number, number>> = {
  2: require('../../../assets/images/garden/mist/level-2.webp'),
  3: require('../../../assets/images/garden/mist/level-3.webp'),
  4: require('../../../assets/images/garden/mist/level-4.webp'),
  5: require('../../../assets/images/garden/mist/level-5.webp'),
  6: require('../../../assets/images/garden/mist/level-6.webp'),
  7: require('../../../assets/images/garden/mist/level-7.webp'),
};

/**
 * One garden of the seven, v3 (award review, approved on 28 November 2026): a card under the sky
 * of its own hour, from the dawn (garden 1) to the night (garden 7). An earned garden shows itself
 * whole; the garden in progress shows itself as it grows, with its bar; a garden to come is a
 * shape in the mist with how to reach it ("Après ta deuxième khatma"), its name still secret,
 * never a padlock (ux-writing › empty states: say what will appear and how). The words never lie
 * on the picture: they keep to their column, and a veil lies under them only where the sky of
 * the hour needs it (accessibility.md › Vision). Each card is one element for VoiceOver.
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
  const sky = cardSkyOf(step.level, {
    dark: colorValuesFor('light').heading,
    light: colorValuesFor('dark').heading,
  });
  const level = t('card.level', { level: step.level });
  const isMist = step.styleId === null;
  const ordinal = t(`ordinal.${step.level - 1}`);
  const name = step.styleId === null ? level : t(`styles.${step.styleId}`);
  let detail: string;
  if (step.status === 'completed' && step.khatm !== null && step.completedOn !== null) {
    detail = t('card.completed', {
      khatm: step.khatm,
      // The date stays on one line: never a year alone at the end (POLISH-CHECKLIST, rule 9).
      date: formatBadgeDate(step.completedOn, i18n.language).replace(/ /g, '\u00a0'),
    });
  } else if (step.status === 'current' && progression !== null) {
    detail = progression.hasStarted
      ? t('card.hizb', { count: progression.hizbCompleted })
      : t('path.currentNotStarted');
  } else {
    detail = t('card.after', { ordinal });
  }
  const label = isMist
    ? t('card.mistLabel', { level: step.level, ordinal })
    : t('card.label', {
        level,
        name,
        detail: step.status === 'completed' ? `${t('path.doneLabel')}, ${detail}` : detail,
      });
  const currentState = progression === null ? BARE_EARTH : currentGardenOf(progression, garden);
  const earned =
    step.status === 'completed' && step.khatm !== null
      ? progression?.completed.find((khatma) => khatma.khatm === step.khatm)
      : undefined;
  const isCurrent = step.status === 'current';
  const progress =
    isCurrent && progression !== null ? progression.hizbCompleted / HIZB_COUNT : null;
  const { gardenCard } = pieceSizes;
  return (
    <View testID={`my-gardens-level-${step.level}`} style={styles.cardRow}>
      <View
        accessible
        accessibilityLabel={label}
        style={[
          styles.card,
          {
            backgroundColor: sky.low,
            backgroundImage: `linear-gradient(${cardSkyAngle()}deg, ${sky.top} 0%, ${sky.mid} ${CARD_GRADIENT.midStop * 100}%, ${sky.low} 100%)`,
            borderColor: isCurrent ? colors.skyCardRimCurrent : colors.skyCardRim,
          },
        ]}
      >
        {step.styleId === null ? (
          <View style={styles.picture} pointerEvents="none">
            {MIST_PICTURES[step.level] === undefined ? null : (
              <Image
                source={MIST_PICTURES[step.level]}
                style={styles.pictureFill}
                contentFit="contain"
                accessible={false}
              />
            )}
            {/* The mist the garden waits in: the foot of its sky, rising over it. */}
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundImage: `linear-gradient(180deg, transparent 38%, ${sky.low}C7 100%)`,
                },
              ]}
            />
          </View>
        ) : (
          <GardenThumb
            styleId={step.styleId}
            state={step.status === 'completed' ? COMPLETE_GARDEN : currentState}
            style={isCurrent ? styles.currentPicture : styles.picture}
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
          <View style={[styles.words, { maxWidth: gardenCard.wordsWidth }]}>
            {isMist ? null : (
              <AppText variant="footnoteEmphasized" color="heading" style={styles.quiet}>
                {level}
              </AppText>
            )}
            <AppText variant="title2" color="heading">
              {name}
            </AppText>
            <AppText variant="subhead" color="heading" style={styles.soft}>
              {detail}
            </AppText>
          </View>
        </AppearanceScope>
        {progress === null || progression === null ? null : (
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
        )}
      </View>
      {earned === undefined ? null : (
        // Beside the card, not inside it: the card is one element for VoiceOver.
        <ActionButton
          variant="tonal"
          symbol={SHARE_SYMBOL}
          label={t('share.button')}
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
          fullWidth={false}
          testID={`my-gardens-share-${earned.khatm}`}
        />
      )}
    </View>
  );
}

/** A colour with an opacity, for a gradient stop. */
function withAlpha(hex: string, alpha: number): string {
  const byte = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
  return `${hex}${byte.toString(16).padStart(2, '0')}`;
}

const { gardenCard } = pieceSizes;

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl },
  header: {
    paddingHorizontal: layout.screenMargin + spacing.xs,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    rowGap: spacing.xs,
  },
  cards: { paddingHorizontal: layout.screenMargin, rowGap: gardenCard.gap },
  cardRow: { rowGap: spacing.sm, alignItems: 'flex-start' },
  // At least the maquette's height; taller when the words grow (Dynamic Type), never cut.
  card: {
    alignSelf: 'stretch',
    minHeight: gardenCard.height,
    paddingTop: gardenCard.top,
    paddingStart: gardenCard.inset,
    paddingBottom: gardenCard.inset * 2 + gardenCard.barHeight,
    borderRadius: radius.gardenCard,
    borderWidth: layout.outlineWidth,
    overflow: 'hidden',
  },
  picture: {
    position: 'absolute',
    end: gardenCard.pictureEnd,
    bottom: gardenCard.pictureBelow,
    width: gardenCard.picture,
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
  },
  pictureFill: { width: '100%', height: '100%' },
  currentPicture: {
    position: 'absolute',
    end: gardenCard.currentEnd,
    bottom: gardenCard.currentBelow,
    width: gardenCard.current,
  },
  words: { rowGap: spacing.xs / 2 },
  quiet: { opacity: CARD_INK.quiet },
  soft: { opacity: CARD_INK.soft },
  thread: {
    position: 'absolute',
    start: gardenCard.inset,
    bottom: gardenCard.inset,
    // As wide as the words above it.
    width: gardenCard.wordsWidth,
  },
  note: { paddingHorizontal: layout.screenMargin + spacing.xs, paddingTop: spacing.lg },
});
