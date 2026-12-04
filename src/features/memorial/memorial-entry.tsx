import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import {
  AppText,
  getWritingDirection,
  Icon,
  layout,
  ShortcutTile,
  spacing,
  stateOpacity,
  useColors,
} from '@/ui';

import { Blessing, EMBLEM_SYMBOL } from './memorial-kit';
import { useMyMemorials } from './use-memorial';

const CHEVRON = { ios: 'chevron.forward', android: 'chevron_right' } as const;

/**
 * The former shortcut of the Quran tab (refonte 10.1). No screen of the app places it since D109:
 * « Pour un défunt » moved to Proches (`MemorialTogether`). It stays exported only while the Quran
 * tab's slot for it exists (`ContentsScreen`, rebuilt by lot 4 of the audit, whose test still draws
 * it); to remove with that slot.
 *
 * @deprecated D109: use `MemorialTogether` in Proches.
 */
export function MemorialShortcut({ onStart }: { onStart: () => void }) {
  const { t } = useGenderedTranslation('memorial');
  const underWay = useMyMemorials().find((khatma) => khatma.completion === null);
  return (
    <ShortcutTile
      label={t('entry.shortcut')}
      detail={
        underWay === undefined
          ? undefined
          : t('entry.shortcutDetail', { name: underWay.name, done: underWay.juzDone })
      }
      accessibilityLabel={t('entry.title')}
      symbol={EMBLEM_SYMBOL}
      tone="gold"
      onPress={onStart}
      testID="memorial-entry-start"
    />
  );
}

/**
 * « Pour un défunt » in Proches, under « Ensemble » (owner's decision of 4 December 2026, question 3
 * of the A-to-Z audit; construct.md, proposal 3; D109): a khatma for a person who died is read with
 * others, so it sits with the groups, no longer among the Quran tab's shortcuts. The rows go into
 * the card of « Ensemble », after its groups, each with a hairline above it, in the rows' own shape
 * (a symbol, a label and its detail, a chevron: lists-and-tables.md › Best practices).
 *
 * - « Pour un défunt », its emblem in ink (audit 53: gold is the reward, never a wash behind an
 *   entry), and where the khatma under way is, « Fatima, 12 juz sur 30 »: it opens that khatma, or
 *   the presentation of a new one before the first.
 * - Then each other khatma made on this phone, its name and the rahma, how many juz are read.
 */
export function MemorialTogether({
  onStart,
  onOpen,
}: {
  onStart: () => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useGenderedTranslation('memorial');
  const khatmas = useMyMemorials();
  const underWay = khatmas.find((khatma) => khatma.completion === null);
  const others = khatmas.filter((khatma) => khatma !== underWay);
  const detail =
    underWay === undefined
      ? undefined
      : t('entry.shortcutDetail', { name: underWay.name, done: underWay.juzDone });
  return (
    <View testID="memorial-together">
      <TogetherRow
        label={t('entry.shortcut')}
        detail={detail}
        leading={
          <Icon
            symbol={EMBLEM_SYMBOL}
            color="ink"
            textStyle="body"
            testID="memorial-together-symbol"
          />
        }
        accessibilityLabel={
          detail === undefined ? t('entry.title') : `${t('entry.title')}, ${detail}`
        }
        onPress={underWay === undefined ? onStart : () => onOpen(underWay.id)}
        testID="memorial-together-start"
      />
      {others.map((khatma) => {
        const state =
          khatma.completion !== null
            ? t('entry.rowDone')
            : t('entry.row', { done: khatma.juzDone });
        return (
          <TogetherRow
            key={khatma.id}
            label={khatma.name}
            trailingOfLabel={<Blessing gender={khatma.gender} align="start" />}
            detail={state}
            accessibilityLabel={t('entry.rowLabel', { name: khatma.name, state })}
            onPress={() => onOpen(khatma.id)}
            testID={`memorial-entry-${khatma.id}`}
          />
        );
      })}
    </View>
  );
}

/** One row of « Ensemble », a hairline above it: the shape of the tab's own rows. */
function TogetherRow({
  label,
  trailingOfLabel,
  detail,
  leading,
  accessibilityLabel,
  onPress,
  testID,
}: {
  label: string;
  trailingOfLabel?: ReactNode;
  detail?: string;
  leading?: ReactNode;
  accessibilityLabel: string;
  onPress: () => void;
  testID: string;
}) {
  const colors = useColors();
  const isMirrored = getWritingDirection() === 'rtl';
  return (
    <View>
      <View style={[styles.separator, { backgroundColor: colors.divider }]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        testID={testID}
      >
        {leading}
        <View style={styles.words}>
          <View style={styles.labelRow}>
            <AppText>{label}</AppText>
            {trailingOfLabel}
          </View>
          {detail === undefined ? null : (
            <AppText variant="subhead" color="muted">
              {detail}
            </AppText>
          )}
        </View>
        {/* The chevron points the way of reading (right-to-left.md › Flip controls that show progress). */}
        <View style={isMirrored ? styles.mirrored : undefined}>
          <Icon symbol={CHEVRON} textStyle="footnote" color="muted" />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  separator: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.controlGap,
    minHeight: layout.touchTarget,
    paddingVertical: spacing.sm,
  },
  words: { flex: 1, gap: spacing.xs / 2 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
  },
  mirrored: { transform: [{ scaleX: -1 }] },
  pressed: { opacity: stateOpacity.pressed },
});
