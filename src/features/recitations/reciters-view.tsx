import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { readyReciters, type Reciter, type ReciterId } from '@/domain/audio';
import type { VerseRef } from '@/domain/quran';
import { useGenderedTranslation } from '@/features/gender';
import { getDisplayedLanguage } from '@/i18n';
import {
  ActionButton,
  AppText,
  Icon,
  layout,
  recitationShapes,
  spacing,
  stateOpacity,
  useColors,
  useSafeInsets,
} from '@/ui';

import { ArabicName, SealOf, SYMBOLS } from './parts';
import type { RecitationController, RecitationSnapshot } from './recitation-controller';
import { SheetHeader } from './sheet-header';
import { surahName } from './surah-name';

const S = recitationShapes;

/**
 * Choosing a reciter (maquette `reciters`, D103). Only the voices that are ready are offered: the
 * reciters still « to confirm » are never shown (rule 2). No photograph: the name in Arabic and in
 * Latin letters (in Arabic, the Arabic name alone: D129), and the seal of the voice, on one
 * screen; under each name whether the words are
 * followed or only the verse. A touch chooses (one choice among a few, shown selected by a ring and
 * a check, never the colour alone: accessibility.md › Vision); « Extrait » lets Al-Fatiha be heard;
 * the green button listens. At large text sizes, two seals to a row (typography.md › Supporting
 * Dynamic Type; the mockup's own note).
 */
export function RecitersView({
  snapshot,
  controller,
  from,
  canGoBack,
  onBack,
  onClose,
}: {
  snapshot: RecitationSnapshot;
  controller: RecitationController;
  /** Where to listen from once chosen (the reader's first « Écouter »), or null. */
  from: VerseRef | null;
  canGoBack: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  const { t } = useGenderedTranslation('recitations');
  const insets = useSafeInsets();
  const reciters = readyReciters();
  const [chosen, setChosen] = useState<ReciterId>(
    snapshot.preferences.reciterId ?? reciters[0]?.id ?? 'mishary-alafasy',
  );
  const isLarge = useWindowDimensions().fontScale >= S.wallLargeTextScale;
  const columns = isLarge ? S.wallColumnsLargeText : S.wallColumns;
  const heard = verseOfSession(snapshot);
  const place = from ?? heard;
  const listen = () => {
    if (from !== null) {
      // The sample, if one plays, gives way to the page.
      controller.stop();
      controller.chooseReciter(chosen);
      controller.listenFrom(from);
    } else {
      controller.chooseReciter(chosen);
    }
    onClose();
  };
  return (
    <View style={styles.root} testID="reciters">
      <ScrollView contentContainerStyle={styles.content}>
        <SheetHeader
          title={t('reciters.title')}
          subtitle={t('reciters.subtitle')}
          canGoBack={canGoBack}
          onBack={onBack}
          onClose={onClose}
        />
        <View style={styles.wall} accessibilityRole="radiogroup">
          {reciters.map((reciter) => (
            <ReciterCell
              key={reciter.id}
              reciter={reciter}
              isChosen={reciter.id === chosen}
              width={`${100 / columns}%`}
              onChoose={() => setChosen(reciter.id)}
            />
          ))}
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + spacing.s3 }]}>
        <AppText variant="footnote" color="inkSecondary" testID="reciters-source">
          {t('reciters.source')}
        </AppText>
        <View style={[styles.actions, isLarge && styles.actionsStacked]}>
          <ActionButton
            label={t('reciters.sample')}
            accessibilityLabel={t('reciters.sampleSpoken')}
            symbol={SYMBOLS.play}
            variant="tonal"
            fullWidth={isLarge}
            onPress={() => controller.playSample(chosen)}
            testID="reciters-sample"
          />
          <ActionButton
            label={
              place === null
                ? t('player.change')
                : t('reciters.listen', { surah: surahName(place.surah) })
            }
            symbol={SYMBOLS.listen}
            grows={!isLarge}
            onPress={listen}
            testID="reciters-listen"
          />
        </View>
      </View>
    </View>
  );
}

function verseOfSession(snapshot: RecitationSnapshot): VerseRef | null {
  const { session } = snapshot;
  if (session.phase === 'idle' || session.phase === 'ended') return null;
  return session.item.kind === 'verse'
    ? session.item.verse
    : { surah: session.item.surah, verse: 1 };
}

function ReciterCell({
  reciter,
  isChosen,
  width,
  onChoose,
}: {
  reciter: Reciter;
  isChosen: boolean;
  width: `${number}%`;
  onChoose: () => void;
}) {
  const { t } = useGenderedTranslation('recitations');
  const colors = useColors();
  const follow =
    reciter.wordTimings === null ? t('reciters.verseFollowed') : t('reciters.wordFollowed');
  // In Arabic a name is written once, in Arabic (D129), as the player and the downloads write it.
  const isArabic = getDisplayedLanguage() === 'ar';
  const name = isArabic ? reciter.name.arabic : reciter.name.latin;
  const ring = S.chosenRingGap + S.chosenRing;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: isChosen, checked: isChosen }}
      accessibilityLabel={t('reciters.spoken', { name, follow })}
      onPress={onChoose}
      testID={`reciter-${reciter.id}`}
      style={({ pressed }) => [styles.cell, { width }, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.sealRoom,
          {
            padding: S.chosenRingGap,
            borderRadius: S.seal.wall / 2 + ring,
            borderColor: isChosen ? colors.action : 'transparent',
          },
        ]}
      >
        <SealOf reciter={reciter} size={S.seal.wall} />
        {isChosen ? (
          <View
            style={[styles.check, { backgroundColor: colors.action, borderColor: colors.canvas }]}
            testID={`reciter-${reciter.id}-chosen`}
          >
            <Icon symbol={SYMBOLS.check} textStyle="caption" color="onAction" />
          </View>
        ) : null}
      </View>
      <ArabicName
        name={reciter.name.arabic}
        variant="reciterName"
        color={isChosen ? 'actionInk' : 'ink'}
      />
      {isArabic ? null : (
        <AppText variant="caption" align="center">
          {reciter.name.latin}
        </AppText>
      )}
      <AppText variant="caption" color="inkSecondary" align="center">
        {follow}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingTop: spacing.s5, paddingBottom: spacing.s4, rowGap: spacing.s4 },
  wall: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.s3,
    rowGap: spacing.s4,
  },
  cell: {
    alignItems: 'center',
    paddingHorizontal: spacing.s1,
    rowGap: spacing.s1 / 2,
    minHeight: layout.touchTarget,
  },
  sealRoom: { borderWidth: S.chosenRing, marginBottom: spacing.s1 },
  check: {
    position: 'absolute',
    top: 0,
    end: 0,
    width: S.chosenCheck,
    height: S.chosenCheck,
    borderRadius: S.chosenCheck / 2,
    borderWidth: spacing.s1 / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.s3,
    rowGap: spacing.s3,
  },
  actions: { flexDirection: 'row', gap: spacing.s2 },
  actionsStacked: { flexDirection: 'column' },
  pressed: { opacity: stateOpacity.pressed },
});
