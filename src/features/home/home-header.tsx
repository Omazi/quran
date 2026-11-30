import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { LocalDate } from '@/domain/shared/local-date';
import {
  AppText,
  GlassSurface,
  Icon,
  Pill,
  layout,
  pieceSizes,
  spacing,
  type TextColorRole,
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
  /** The line says a drought (« 3 jours sans eau »): it takes the thirst's ink (rendu 4.7). */
  isDroughtLine?: boolean;
  streakDays: number;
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
 * The top of the home screen (rapport ui-complet, 4.1, approved by the owner on 29 November 2026,
 * answers 2 and 6): the day, the serif title and, on the title's line, the streak named in full on
 * glass (« 26 jours de suite »: a number with its unit, ux-writing › clarity). The profile circle
 * has left the top: the Profil tab is there (tab-bars.md › Best practices: a tab bar is how people
 * move between top-level sections). The title is the screen's heading for VoiceOver; at large text
 * sizes the streak goes under the title rather than squeeze it (typography.md › Supporting Dynamic
 * Type), as rendu 4.1-lg draws it.
 */
export function HomeHeader({
  today,
  line = null,
  isDroughtLine = false,
  streakDays,
  glass,
  datePreview,
}: HomeHeaderProps) {
  const { t, i18n } = useTranslation('home');
  const isStacked = useWindowDimensions().fontScale > layout.sideBySideMaxFontScale;
  const streakColor = streakDays > 0 ? 'water' : 'muted';
  const streakLabel = t('streak', { count: streakDays });
  const lineColor: TextColorRole = isDroughtLine
    ? 'thirst'
    : glass === undefined
      ? 'dateLabel'
      : 'heading';
  const dateText = (
    <AppText variant="subhead" emphasized color={lineColor} testID="home-sky-line">
      {line ?? formatHeaderDate(today, i18n.language)}
    </AppText>
  );
  const streak =
    glass === undefined ? (
      <Pill
        symbol={HOME_SYMBOLS.streak}
        symbolColor={streakColor}
        label={t('streakPill', { count: streakDays })}
        accessibilityLabel={streakLabel}
        testID="home-streak"
      />
    ) : (
      // One element for VoiceOver, which says what the days count: « 26 jours d’arrosage de
      // suite » (voiceover.md › Labels). The pill keeps the 44-point row of a control
      // (buttons.md › Best practices) though it does nothing: it says, it is not pressed.
      <View
        style={styles.streakRow}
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
          <Icon symbol={HOME_SYMBOLS.streak} textStyle="footnote" color={streakColor} />
          <AppText variant="footnote" emphasized color="heading" testID="home-streak-text">
            {t('streakPill', { count: streakDays })}
          </AppText>
        </GlassSurface>
      </View>
    );
  return (
    <View style={styles.header}>
      {/* The day on its own line, the whole width: it never squeezes against the streak. */}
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
      <View style={[styles.row, isStacked ? styles.stacked : styles.inline]}>
        <AppText variant="largeTitle" color="heading" style={styles.title}>
          {t('title')}
        </AppText>
        {streak}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: layout.screenMargin, paddingTop: layout.controlGap },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
  inline: { flexWrap: 'nowrap' },
  // At large text sizes the streak goes under the title, at the start (rendu 4.1-lg).
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  title: { flexShrink: 1 },
  streakRow: { minHeight: layout.touchTarget, justifyContent: 'center' },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: pieceSizes.streakPill,
    paddingStart: spacing.sm + spacing.xs,
    paddingEnd: spacing.md,
  },
});
