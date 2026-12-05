import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, getWritingDirection, Icon, layout, spacing, stateOpacity, useColors } from '@/ui';

import { Blessing, EMBLEM_SYMBOL } from './memorial-kit';
import { useMyMemorials } from './use-memorial';

const CHEVRON = { ios: 'chevron.forward', android: 'chevron_right' } as const;
const PLUS = { ios: 'plus', android: 'add' } as const;

/**
 * « Pour un défunt » in Proches, under « Ensemble » (owner's decision of 4 December 2026, question 3
 * of the A-to-Z audit; construct.md, proposal 3; D109, then « Finitions » of D110): a khatma for a
 * person who died is read with others, so it sits with the groups. The rows go into the card of
 * « Ensemble », after its groups, each with a hairline above it, in the rows' own shape (a symbol,
 * a label and its detail, a chevron: lists-and-tables.md › Best practices).
 *
 * - One row per khatma under way, « Fatima, 12 juz sur 30 », each opening its own: a phone holds
 *   several khatmas, one for each person.
 * - Each khatma already finished follows, its name and the rahma, « Les 30 juz sont lus ».
 * - Last, « Nouvelle khatma pour un défunt » with a plus (the symbol of adding, in ink), which opens
 *   the creation (`onCreate`), the presentation having been seen.
 * - Before the first khatma there is one row only, which says what it is (D114, mockup
 *   `decouverte-defunt`): « Lire pour un défunt » and « Une khatma partagée avec ses proches, et un
 *   jardin qui grandit à chaque page. », with the emblem in ink (the mockup's gold tile went with
 *   audit 53: gold is the reward). It opens the presentation (`onStart`).
 */
export function MemorialTogether({
  onStart,
  onCreate,
  onOpen,
}: {
  onStart: () => void;
  onCreate: () => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useGenderedTranslation('memorial');
  const khatmas = useMyMemorials();
  const underWay = khatmas.filter((khatma) => khatma.completion === null);
  const finished = khatmas.filter((khatma) => khatma.completion !== null);
  return (
    <View testID="memorial-together">
      {underWay.map((khatma) => {
        const state = t('entry.row', { done: khatma.juzDone });
        return (
          <TogetherRow
            key={khatma.id}
            label={t('entry.shortcutDetail', { name: khatma.name, done: khatma.juzDone })}
            leading={
              <Icon
                symbol={EMBLEM_SYMBOL}
                color="ink"
                textStyle="body"
                testID="memorial-together-symbol"
              />
            }
            accessibilityLabel={t('entry.rowLabel', { name: khatma.name, state })}
            onPress={() => onOpen(khatma.id)}
            testID={`memorial-entry-${khatma.id}`}
          />
        );
      })}
      {finished.map((khatma) => {
        const state = t('entry.rowDone');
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
      {khatmas.length === 0 ? (
        // Before the first khatma the row says what it is (D114, mockup `decouverte-defunt`):
        // « Lire pour un défunt » and its sentence, the words of the presentation it opens.
        <TogetherRow
          label={t('entry.title')}
          detail={t('entry.text')}
          isDetailFull
          leading={
            <Icon
              symbol={EMBLEM_SYMBOL}
              color="ink"
              textStyle="body"
              testID="memorial-together-start-symbol"
            />
          }
          accessibilityLabel={`${t('entry.title')}, ${t('entry.text')}`}
          onPress={onStart}
          testID="memorial-together-start"
        />
      ) : (
        <TogetherRow
          label={t('entry.new')}
          leading={
            <Icon
              symbol={PLUS}
              color="ink"
              textStyle="body"
              testID="memorial-together-new-symbol"
            />
          }
          accessibilityLabel={t('entry.new')}
          onPress={onCreate}
          testID="memorial-together-start"
        />
      )}
    </View>
  );
}

/** One row of « Ensemble », a hairline above it: the shape of the tab's own rows. */
function TogetherRow({
  label,
  trailingOfLabel,
  detail,
  isDetailFull = false,
  leading,
  accessibilityLabel,
  onPress,
  testID,
}: {
  label: string;
  trailingOfLabel?: ReactNode;
  detail?: string;
  /** The detail is a sentence: it wraps as far as the text size asks, never cut. */
  isDetailFull?: boolean;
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
            <AppText variant="subhead" color="muted" numberOfLines={isDetailFull ? undefined : 2}>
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
