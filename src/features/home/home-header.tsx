import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { LocalDate } from '@/domain/shared/local-date';
import {
  AppText,
  Avatar,
  GlassSurface,
  Icon,
  Pill,
  layout,
  pieceSizes,
  spacing,
  stateOpacity,
} from '@/ui';

import { HOME_SYMBOLS } from './config';
import { formatHeaderDate } from './format-date';

export interface HomeHeaderProps {
  today: LocalDate;
  /**
   * The line above the title in place of the date, v3: what the sky is doing near sunrise and
   * sunset ("Le soleil se couche dans 36 min"), or how long the garden has been without water.
   */
  line?: string | null;
  streakDays: number;
  /** The initial of the signed-in person; null shows a symbol instead. */
  avatarInitial: string | null;
  onOpenProfile: () => void;
  /**
   * Over the home garden's sky (maquette-wow): the streak on glass, the date in the title's colour
   * (`dateLabel` was made for the peach gradient). Absent: the gradient layouts (dead, complete).
   */
  glass?: { readonly appearance: 'light' | 'dark'; readonly veil: number };
  /**
   * Test builds only: a long-press on the date opens the preview of the garden's states. Absent
   * in a published build, where the date is plain text.
   */
  datePreview?: { readonly onOpen: () => void; readonly hint: string };
}

/**
 * The top of the home screen (accueil.png): the day, the serif title, the streak in its pill and
 * the person's avatar, which opens the profile. The title is the screen's heading for VoiceOver;
 * the date and title stack over the pill and avatar when the text is too large to share the row.
 */
export function HomeHeader({
  today,
  line = null,
  streakDays,
  avatarInitial,
  onOpenProfile,
  glass,
  datePreview,
}: HomeHeaderProps) {
  const { t, i18n } = useTranslation('home');
  // The line above the title wraps beside the streak rather than pushing it to a second row; at
  // large text sizes the whole row stacks (typography.md › Supporting Dynamic Type).
  const isStacked = useWindowDimensions().fontScale > layout.sideBySideMaxFontScale;
  const streakColor = streakDays > 0 ? 'water' : 'muted';
  const streakLabel = t('streak', { count: streakDays });
  const dateText = (
    <AppText
      variant="subhead"
      color={glass === undefined ? 'dateLabel' : 'heading'}
      testID="home-sky-line"
    >
      {line ?? formatHeaderDate(today, i18n.language)}
    </AppText>
  );
  // "12 j": the number, and its unit smaller and quieter (v3, `.streak small`).
  const streakValue = (
    <View style={styles.streakValue} testID="home-streak-text">
      <AppText variant="title3">{String(streakDays)}</AppText>
      <AppText variant="subheadEmphasized" color="muted">
        {t('streakUnit')}
      </AppText>
    </View>
  );
  return (
    <View style={[styles.row, isStacked ? styles.stacked : styles.inline]}>
      <View style={styles.titles}>
        {datePreview === undefined ? (
          dateText
        ) : (
          <Pressable
            onLongPress={datePreview.onOpen}
            accessibilityRole="text"
            accessibilityHint={datePreview.hint}
            hitSlop={spacing.sm}
            testID="home-date"
          >
            {dateText}
          </Pressable>
        )}
        <AppText variant="largeTitle" color="heading">
          {t('title')}
        </AppText>
      </View>
      <View style={styles.trailing}>
        {glass === undefined ? (
          <Pill
            symbol={HOME_SYMBOLS.streak}
            symbolColor={streakColor}
            label={t('progress.days', { count: streakDays })}
            accessibilityLabel={streakLabel}
            testID="home-streak"
          />
        ) : (
          // What the number counts, « d’arrosage », under the pill rather than in it, so that the
          // pill keeps its width and the title its line on a narrow phone (owner's brief on the
          // home's clarity, 29 November 2026: a number with no name asked to be guessed;
          // ux-writing › clarity). It is written in the date's colour, read on the sky as the date
          // is (`headerVeil`). VoiceOver reads the whole: « 12 jours d’arrosage de suite ».
          <View
            style={styles.streakColumn}
            accessible
            accessibilityLabel={streakLabel}
            testID="home-streak"
          >
            <GlassSurface
              appearance={glass.appearance}
              shape="capsule"
              veil={glass.veil}
              style={styles.streakChip}
            >
              <Icon symbol={HOME_SYMBOLS.streak} textStyle="headline" color={streakColor} />
              {streakValue}
            </GlassSurface>
            <AppText variant="caption" color="heading" testID="home-streak-caption">
              {t('streakCaption')}
            </AppText>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('profile')}
          onPress={onOpenProfile}
          hitSlop={spacing.xs}
          style={({ pressed }) => [styles.avatarButton, pressed && styles.pressed]}
          testID="home-profile"
        >
          <Avatar
            content={
              avatarInitial === null ? { symbol: HOME_SYMBOLS.person } : { initial: avatarInitial }
            }
            color="self"
            size="medium"
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: spacing.md,
    rowGap: spacing.sm,
    paddingHorizontal: layout.screenMargin + spacing.xs,
    paddingTop: layout.controlGap,
  },
  inline: { flexWrap: 'nowrap' },
  stacked: { flexWrap: 'wrap' },
  titles: { flexShrink: 1 },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: pieceSizes.actionHeight,
    paddingHorizontal: spacing.md,
  },
  streakColumn: { alignItems: 'center', rowGap: spacing.xs },
  streakValue: { flexDirection: 'row', alignItems: 'baseline', columnGap: spacing.xs },
  // The top of the pill and the avatar's middle aligned as before; the caption hangs below.
  trailing: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.sm },
  avatarButton: {
    minWidth: layout.touchTarget,
    minHeight: Math.max(layout.touchTarget, pieceSizes.actionHeight),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
});
