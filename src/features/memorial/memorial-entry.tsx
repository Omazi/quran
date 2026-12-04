import { Pressable, StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { AppText, Card, Icon, ShortcutTile, layout, spacing, stateOpacity, useColors } from '@/ui';

import { Blessing, EMBLEM_SYMBOL, GroupLabel } from './memorial-kit';
import { useMyMemorials } from './use-memorial';

const CHEVRON = { ios: 'chevron.forward', android: 'chevron_right' } as const;

/**
 * « Pour un défunt », the third of the Quran tab's shortcuts (refonte 10.1 and 6.1; owner,
 * answer 8: a shortcut beside « Reconnaître » and « Mémoriser », no more big card): the emblem of
 * « Lire pour un défunt », the drop, on a wash of gold, the gold of remembrance, never a button
 * colour. It opens the presentation of a new khatma; those already made stay listed under the
 * shortcuts (`MemorialEntry`).
 */
export function MemorialShortcut({ onStart }: { onStart: () => void }) {
  const { t } = useGenderedTranslation('memorial');
  // The khatma under way (the first one not finished), « Ahmed, 12 juz sur 30 »; nothing else.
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
 * « En mémoire »: the khatmas for a person who died already made on this phone, each row opening
 * its khatma (its name, the rahma, how many juz are read). Nothing before the first one: the
 * shortcut is the way in, and an empty card would only say there is nothing.
 */
export function MemorialEntry({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useGenderedTranslation('memorial');
  const colors = useColors();
  const khatmas = useMyMemorials();
  if (khatmas.length === 0) return null;
  return (
    <View style={styles.section} testID="memorial-entry">
      <GroupLabel title={t('entry.section')} />
      <Card contentGap="md">
        <View>
          {khatmas.map((khatma, index) => {
            const state =
              khatma.completion !== null
                ? t('entry.rowDone')
                : t('entry.row', { done: khatma.juzDone });
            return (
              <Pressable
                key={khatma.id}
                accessibilityRole="button"
                accessibilityLabel={t('entry.rowLabel', { name: khatma.name, state })}
                onPress={() => onOpen(khatma.id)}
                style={({ pressed }) => [
                  styles.khatma,
                  index > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: colors.hairline,
                  },
                  pressed && styles.pressed,
                ]}
                testID={`memorial-entry-${khatma.id}`}
              >
                <View style={styles.words}>
                  <View style={styles.nameRow}>
                    <AppText variant="callout" emphasized color="ink">
                      {khatma.name}
                    </AppText>
                    <Blessing gender={khatma.gender} align="start" />
                  </View>
                  <AppText variant="subhead" color="ink2">
                    {state}
                  </AppText>
                </View>
                <Icon symbol={CHEVRON} textStyle="footnote" color="inkFaint" />
              </Pressable>
            );
          })}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { rowGap: spacing.s2 },
  words: { flex: 1, rowGap: spacing.s1 },
  khatma: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.s2,
    minHeight: layout.touchTarget,
    paddingVertical: spacing.s3,
  },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: spacing.s2 },
  pressed: { opacity: stateOpacity.pressed },
});
