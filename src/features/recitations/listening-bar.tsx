import { Pressable, StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { getDisplayedLanguage } from '@/i18n';
import {
  AppText,
  ProgressThread,
  readerShapes,
  recitationShapes,
  spacing,
  stateOpacity,
} from '@/ui';
// Deep import: the reader's index imports this bar's screen, its glass is a leaf.
import { ReaderGlass } from '@/features/reader/reader-glass';

import { ArabicName, PlayButton, SealOf, SYMBOLS, WellButton } from './parts';
import { isSessionActive, type RecitationSnapshot } from './recitation-controller';
import { surahName } from './surah-name';

export interface ListeningBarProps {
  readonly snapshot: RecitationSnapshot;
  readonly onOpenPlayer: () => void;
  readonly onOpenRepeat: () => void;
  readonly onTogglePlay: () => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  /**
   * Where the bar lies: in its own capsule of glass over the page (the default), or bare in the
   * reader's leather binding (D148, « la page reliée »), the transport first and its play button
   * tooled in gold, the reciter's name closing the row as the mockup draws it.
   */
  readonly surface?: 'glass' | 'binding';
}

/**
 * The listening bar (maquette comprendre-ecouter `listen-play`, `listen-repeat`; D103): one capsule
 * of glass floating where the reader's bar stands, because it floats over the page
 * (liquid-glass.md › Where the material belongs). On the leading side the reciter's seal and name
 * and the verse heard: a touch opens the full player in a sheet (sheets.md). Then the verse before,
 * play or pause (the one green control, liquid-glass.md › Color on glass), the verse after. During
 * « Répéter » the verse before and after give way to the repeat button, which shows how many times
 * each verse is heard, and a water line with a notch per listen counts them (the direction's water
 * thread); in the silence, the bar says « À toi : redis le verset ». The text says everything the
 * colour says (accessibility.md › Vision).
 */
export function ListeningBar({
  snapshot,
  onOpenPlayer,
  onOpenRepeat,
  onTogglePlay,
  onPrevious,
  onNext,
  surface = 'glass',
}: ListeningBarProps) {
  const { t } = useGenderedTranslation('recitations');
  const { session, reciter, repeat } = snapshot;
  if (reciter === null || !isSessionActive(session) || session.phase === 'unavailable') {
    return null;
  }
  const isArabic = getDisplayedLanguage() === 'ar';
  const step = session.step;
  const isSayBack = session.phase === 'sayBack' || step?.kind === 'sayBack';
  const isPlaying = session.phase === 'playing' || session.phase === 'sayBack';
  const { item } = session;
  const where =
    item.kind === 'verse'
      ? t('bar.verse', { surah: surahName(item.verse.surah), verse: item.verse.verse })
      : t('bar.basmala', { surah: surahName(item.surah) });
  const subtitle =
    step === null
      ? where
      : t('bar.listenOf', {
          verse: step.verse.verse,
          listen: step.listen,
          count: step.listensOfVerse,
        });
  const name = isArabic ? reciter.name.arabic : reciter.name.latin;
  const isBinding = surface === 'binding';
  const who = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isSayBack ? `${t('bar.sayBack')}. ${subtitle}` : `${name}. ${subtitle}`}
      accessibilityHint={t('bar.openPlayer')}
      accessibilityLiveRegion={isSayBack ? 'polite' : 'none'}
      onPress={onOpenPlayer}
      testID="listening-bar-open"
      style={({ pressed }) => [styles.who, pressed && styles.pressed]}
    >
      {isBinding ? null : (
        <SealOf reciter={reciter} size={recitationShapes.seal.bar} testID="listening-bar-seal" />
      )}
      <View style={styles.words}>
        {isSayBack ? (
          <AppText variant="subhead" emphasized color="actionInk" numberOfLines={2}>
            {t('bar.sayBack')}
          </AppText>
        ) : isArabic ? (
          <ArabicName
            name={reciter.name.arabic}
            variant="reciterNameBar"
            color="glassInk"
            align="start"
            numberOfLines={1}
          />
        ) : (
          <AppText
            variant="subhead"
            emphasized
            color="glassInk"
            align={isBinding ? 'end' : 'start'}
            numberOfLines={1}
          >
            {reciter.name.latin}
          </AppText>
        )}
        <AppText
          variant="footnote"
          color="glassInk2"
          align={isBinding ? 'end' : 'start'}
          numberOfLines={2}
          testID="listening-bar-where"
        >
          {subtitle}
        </AppText>
        {step === null ? null : (
          <ProgressThread
            value={{
              kind: 'counted',
              reached: isSayBack ? step.listen : step.listen - 1,
              total: step.listensOfVerse,
            }}
            weight="thin"
            hasNotches
            isGoldWhenComplete={false}
            accessibilityLabel={t('bar.repeat')}
            accessibilityValue={t('bar.listensSpoken', {
              listen: step.listen,
              count: step.listensOfVerse,
            })}
            style={styles.thread}
            testID="listening-bar-thread"
          />
        )}
      </View>
    </Pressable>
  );
  const transport = (
    <View style={styles.transport} testID="listening-bar-transport">
      {repeat !== null ? (
        <WellButton
          symbol={SYMBOLS.repeat}
          label={`${t('bar.repeat')}, ${t('bar.repeatValue', { count: repeat.timesPerVerse })}`}
          onPress={onOpenRepeat}
          color="actionInk"
          badge={String(repeat.timesPerVerse)}
          testID="listening-bar-repeat"
        />
      ) : (
        <WellButton
          symbol={SYMBOLS.previous}
          label={t('controls.previous')}
          onPress={onPrevious}
          followsReadingOrder
          isBare={isBinding}
          testID="listening-bar-previous"
        />
      )}
      <PlayButton
        isPlaying={isPlaying}
        size={recitationShapes.barButton}
        label={isPlaying ? t('controls.pause') : t('controls.play')}
        onPress={onTogglePlay}
        tone={isBinding ? 'tooled' : 'action'}
        testID="listening-bar-play"
      />
      {repeat !== null ? null : (
        <WellButton
          symbol={SYMBOLS.next}
          label={t('controls.next')}
          onPress={onNext}
          followsReadingOrder
          isBare={isBinding}
          testID="listening-bar-next"
        />
      )}
    </View>
  );
  if (isBinding) {
    return (
      <View style={[styles.bar, styles.barBinding]} testID="listening-bar">
        {transport}
        {who}
      </View>
    );
  }
  return (
    <ReaderGlass style={styles.bar} testID="listening-bar">
      {who}
      {transport}
    </ReaderGlass>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: recitationShapes.barHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
    paddingVertical: spacing.s1 + spacing.s1 / 2,
    paddingStart: spacing.s2 + spacing.s1 / 2,
    paddingEnd: readerShapes.glassBarPadding + spacing.s1 / 2,
  },
  who: {
    flex: 1,
    minWidth: 0,
    minHeight: recitationShapes.barButton,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2 + spacing.s1 / 2,
  },
  words: { flex: 1, minWidth: 0 },
  transport: { flexDirection: 'row', alignItems: 'center', gap: spacing.s2 },
  // Bare in the binding: the binding's row gives the sides, its leather the ground.
  barBinding: {
    minHeight: readerShapes.mushaf.bindingRow,
    paddingStart: 0,
    paddingEnd: 0,
    gap: spacing.s3,
  },
  thread: { marginTop: spacing.s1 },
  pressed: { opacity: stateOpacity.pressed },
});
