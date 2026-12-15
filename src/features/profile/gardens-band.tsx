import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { GardenState } from '@/domain/garden';
import type { Progression } from '@/domain/levels';
import { HIZB_COUNT } from '@/domain/quran';
import type { LocalDate } from '@/domain/shared/local-date';
import { GARDEN_PICTURE_ASPECT_RATIO } from '@/features/garden';
import {
  CARD_GRADIENT,
  cardSkyOf,
  currentGardenOf,
  GARDEN_HOURS,
  GardenThumb,
} from '@/features/gardens';
import {
  AppearanceScope,
  AppText,
  colorValuesFor,
  fontFamily,
  getWritingDirection,
  Icon,
  layout,
  pieceSizes,
  profileShapes,
  ProgressThread,
  radius,
  spacing,
  stateOpacity,
  textStyles,
} from '@/ui';

import { PROFILE_STACK_FROM_SCALE, PROFILE_SYMBOLS } from './config';

const SKY_INKS = { dark: colorValuesFor('light').heading, light: colorValuesFor('dark').heading };

function gradientOf(
  level: number,
  angle: number,
): { backgroundColor: string; backgroundImage: string } {
  const sky = cardSkyOf(level, SKY_INKS);
  return {
    backgroundColor: sky.low,
    backgroundImage: `linear-gradient(${angle}deg, ${sky.top} 0%, ${sky.mid} ${CARD_GRADIENT.midStop * 100}%, ${sky.low} 100%)`,
  };
}

export interface GardensBandProps {
  progression: Progression;
  garden: GardenState | null;
  /** The end of the khatma in progress at the pace of the daily goal; null once unknown. */
  estimatedEnd: LocalDate | null;
  dailyGoalPages: number;
  /** True before the first page: the band says what the gardens are, not when one ends. */
  isFirstDay: boolean;
  onOpen: () => void;
}

/**
 * « Tes jardins » (D134, question 4): one band instead of the badges and the khatma card: the
 * garden in progress under the sky of its hour, then the six others as numbered skies from dawn to
 * night (the hours of « Mes jardins », D88), the gardens to come without name nor picture (the
 * surprise of D46); under it, the estimated end at the pace of the daily goal. The whole band is
 * one button that opens « Mes jardins », where each garden, its badge and its « Partager » are
 * (buttons.md › Best practices: the whole surface is the target).
 */
export function GardensBand({
  progression,
  garden,
  estimatedEnd,
  dailyGoalPages,
  isFirstDay,
  onOpen,
}: GardensBandProps) {
  const { t, i18n } = useTranslation('profile');
  const { t: tGardens } = useTranslation('gardens');
  const { fontScale } = useWindowDimensions();
  const isStacked = fontScale >= PROFILE_STACK_FROM_SCALE;
  const isRightToLeft = getWritingDirection() === 'rtl';
  const angle = isRightToLeft
    ? pieceSizes.gardenCard.skyAngle.rightToLeft
    : pieceSizes.gardenCard.skyAngle.leftToRight;
  const { level, styleId } = progression;
  const name = tGardens(`styles.${styleId}`);
  const detail =
    progression.hasStarted || (progression.currentKhatm === 1 && progression.hizbCompleted > 0)
      ? tGardens('card.hizb', { count: progression.hizbCompleted })
      : tGardens('path.currentNotStarted');
  const showsThread = detail !== tGardens('path.currentNotStarted');
  const sky = cardSkyOf(Math.min(level, GARDEN_HOURS.length), SKY_INKS);
  const ahead = Math.max(0, GARDEN_HOURS.length - level);
  const note = isFirstDay
    ? t('band.first')
    : [
        estimatedEnd === null
          ? null
          : t('band.estimate', {
              count: dailyGoalPages,
              date: new Intl.DateTimeFormat(`${i18n.language}-u-nu-latn`, {
                day: 'numeric',
                month: 'long',
                timeZone: 'UTC',
              }).format(new Date(`${estimatedEnd}T00:00:00Z`)),
            }),
        ahead === 0 ? null : t(`band.surprise.${ahead}`),
      ]
        .filter((sentence): sentence is string => sentence !== null)
        .join(' ');
  const levels = GARDEN_HOURS.map((_, index) => index + 1);
  return (
    <View style={styles.group}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tGardens('badges.seeAll')}
        accessibilityValue={{ text: t('band.value', { garden: name, detail }) }}
        onPress={onOpen}
        style={({ pressed }) => [pressed && styles.pressed]}
        testID="profile-open-gardens"
      >
        <View style={styles.head}>
          <AppText variant="title2" color="heading" accessibilityRole="header" style={styles.title}>
            {t('band.title')}
          </AppText>
          <Icon symbol={PROFILE_SYMBOLS.disclosure} textStyle="headline" color="inkFaint" />
        </View>
        <View
          style={[
            styles.band,
            { height: isStacked ? profileShapes.bandHeightStacked : profileShapes.bandHeight },
          ]}
          testID="profile-band"
        >
          {levels.map((step) =>
            step === Math.min(level, GARDEN_HOURS.length) ? (
              <View
                key={step}
                style={[styles.current, gradientOf(step, angle)]}
                testID="profile-band-current"
              >
                <GardenThumb
                  styleId={styleId}
                  state={currentGardenOf(progression, garden)}
                  style={styles.picture}
                  // The person's own garden, a third of a screen wide (D163).
                  prefersPack
                />
                <AppearanceScope appearance={sky.appearance}>
                  <View style={styles.words}>
                    <AppText variant="headline" color="heading">
                      {name}
                    </AppText>
                    <AppText variant="footnote" color="heading">
                      {detail}
                    </AppText>
                    {showsThread ? (
                      <ProgressThread
                        value={{
                          kind: 'counted',
                          reached: progression.hizbCompleted,
                          total: HIZB_COUNT,
                        }}
                        weight="thin"
                        isGoldWhenComplete={false}
                        accessibilityLabel={name}
                        accessibilityValue={detail}
                        style={styles.thread}
                      />
                    ) : null}
                  </View>
                </AppearanceScope>
              </View>
            ) : (
              <View key={step} style={[styles.strip, gradientOf(step, 180)]}>
                <AppText
                  variant="footnote"
                  align="center"
                  style={[styles.number, { color: cardSkyOf(step, SKY_INKS).ink }]}
                >
                  {String(step)}
                </AppText>
              </View>
            ),
          )}
        </View>
      </Pressable>
      <AppText variant="footnote" color="ink3" style={styles.note} testID="profile-band-note">
        {note}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginTop: profileShapes.bandTop },
  pressed: { opacity: stateOpacity.pressed },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: layout.touchTarget,
  },
  title: { flexShrink: 1 },
  band: { flexDirection: 'row', columnGap: profileShapes.bandGap, marginTop: spacing.xs },
  current: { flex: 1, borderRadius: radius.m, overflow: 'hidden' },
  picture: {
    position: 'absolute',
    start: '2%',
    bottom: `${-profileShapes.bandPictureSink * 100}%`,
    width: `${profileShapes.bandPictureShare * 100}%`,
    aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
  },
  words: { paddingHorizontal: spacing.md, paddingTop: spacing.s3 + 2, rowGap: spacing.none },
  thread: { marginTop: spacing.sm },
  strip: {
    width: profileShapes.stripWidth,
    borderRadius: radius.full,
    justifyContent: 'flex-end',
    paddingBottom: profileShapes.stripNumberBottom,
  },
  number: { fontFamily: fontFamily.display, fontSize: textStyles.footnote.fontSize },
  note: { marginTop: profileShapes.bandNoteTop },
});
