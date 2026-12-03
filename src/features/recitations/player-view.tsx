import { StyleSheet, View } from 'react-native';

import {
  PLAYBACK_SPEEDS,
  STOP_CHOICES,
  isPlaybackSpeed,
  isStopChoice,
  type PlaybackSpeed,
  type StopChoice,
} from '@/domain/audio';
import { quranStructure } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import { useGenderedTranslation } from '@/features/gender';
import { getDisplayedLanguage } from '@/i18n';
import {
  AppText,
  ChoiceRow,
  GroupedList,
  ListRow,
  ListSection,
  ProgressThread,
  layout,
  ltrFigure,
  recitationShapes,
  spacing,
} from '@/ui';

import { ArabicName, PlayButton, SealOf, SYMBOLS, WellButton } from './parts';
import {
  isSessionActive,
  type RecitationController,
  type RecitationSnapshot,
} from './recitation-controller';
import { surahName } from './surah-name';

const S = recitationShapes;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/** « 0:14 »: minutes and seconds, as the system's players write a time. */
function clockOf(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / MS_PER_SECOND));
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  return `${minutes}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, '0')}`;
}

const SPEED_KEY: Record<PlaybackSpeed, string> = {
  0.75: 'player.speedSlow',
  1: 'player.speedNormal',
  1.25: 'player.speedFast',
};
const STOP_KEY: Record<StopChoice, string> = {
  page: 'player.stopPage',
  surah: 'player.stopSurah',
  never: 'player.stopNever',
};

/**
 * The full player, in the listening sheet (maquette `player`, D103). The reciter's seal large on
 * the deep water (the picture of the lock screen too, never a photograph), the names, the verse
 * heard and its water line with its times (the direction's thread for a progress; progress-
 * indicators.md › Best practices: determinate), three controls with the green one in the middle,
 * then the settings in the system's grouped list: Répéter, the speed and the stop in the system's
 * pop-up menus (pop-up-buttons.md › Best practices: a flat list of exclusive options, the current
 * one shown), the reciter, the downloads. Under them, in words: listening waters nothing (D82),
 * and where the voice and the word timings come from (rule 13).
 */
export function PlayerView({
  snapshot,
  controller,
  from,
  onOpen,
}: {
  snapshot: RecitationSnapshot;
  controller: RecitationController;
  from: VerseRef | null;
  onOpen: (view: 'repeat' | 'reciters' | 'downloads') => void;
}) {
  const { t } = useGenderedTranslation('recitations');
  const { session, reciter, preferences, repeat } = snapshot;
  const isArabic = getDisplayedLanguage() === 'ar';
  const isActive = isSessionActive(session);
  const isPlaying = session.phase === 'playing' || session.phase === 'sayBack';
  const item = isActive ? session.item : null;
  const verse = item === null ? null : item.kind === 'verse' ? item.verse : null;
  const surah = item === null ? null : item.kind === 'verse' ? item.verse.surah : item.surah;
  const where =
    surah === null
      ? t('player.idle')
      : verse === null
        ? t('player.basmala', { surah: surahName(surah) })
        : t('player.where', {
            surah: surahName(verse.surah),
            verse: verse.verse,
            count: quranStructure.surah(verse.surah).verseCount,
          });
  const positionMs =
    session.phase === 'playing' || session.phase === 'paused' ? session.positionMs : 0;
  const durationMs =
    session.phase === 'playing' || session.phase === 'paused' ? session.durationMs : 0;
  const share = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;
  const canMove = isActive && session.index !== null;
  const reciterToShow = reciter ?? null;
  const downloaded =
    reciterToShow === null
      ? 0
      : controller.surahStatuses(reciterToShow.id).filter((status) => status.state === 'downloaded')
          .length;
  const togglePlay = () => {
    if (isActive) controller.togglePlay();
    else if (from !== null) controller.listenFrom(from);
  };
  const secondsOf = (ms: number) => t('player.seconds', { count: Math.round(ms / MS_PER_SECOND) });
  const credit = [
    t('player.notCounted'),
    reciterToShow === null
      ? null
      : t('player.credit', {
          reciter: isArabic ? reciterToShow.name.arabic : reciterToShow.name.latin,
        }),
    reciterToShow === null || reciterToShow.wordTimings === null
      ? null
      : t(reciterToShow.wordTimings === 'quranlab' ? 'player.timingsQuranLab' : 'player.timings'),
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const header = (
    <View style={styles.header} testID="player">
      {reciterToShow === null ? null : (
        <View style={styles.art}>
          <SealOf reciter={reciterToShow} size={S.seal.art} ground="deep" testID="player-art" />
        </View>
      )}
      {reciterToShow === null ? null : (
        <View>
          <ArabicName name={reciterToShow.name.arabic} variant="reciterNameLarge" />
          {isArabic ? null : (
            <AppText variant="title2" align="center">
              {reciterToShow.name.latin}
            </AppText>
          )}
        </View>
      )}
      <AppText variant="subhead" color="inkSecondary" align="center" testID="player-where">
        {where}
      </AppText>
      <View style={styles.progress}>
        <ProgressThread
          value={{ kind: 'continuous', progress: share }}
          isGoldWhenComplete={false}
          accessibilityLabel={t('player.progress')}
          accessibilityValue={t('player.progressValue', {
            elapsed: secondsOf(positionMs),
            total: secondsOf(durationMs),
          })}
          testID="player-thread"
        />
        <View style={styles.times} importantForAccessibility="no-hide-descendants">
          <AppText variant="caption" color="inkSecondary" style={ltrFigure}>
            {clockOf(positionMs)}
          </AppText>
          <AppText variant="caption" color="inkSecondary" style={ltrFigure}>
            {clockOf(durationMs)}
          </AppText>
        </View>
      </View>
      <View style={styles.controls}>
        <WellButton
          symbol={SYMBOLS.previous}
          label={t('controls.previous')}
          size={S.playerButton}
          onPress={controller.previous}
          disabled={!canMove}
          followsReadingOrder
          testID="player-previous"
        />
        <PlayButton
          isPlaying={isPlaying}
          size={S.playerMainButton}
          label={isPlaying ? t('controls.pause') : t('controls.play')}
          onPress={togglePlay}
          disabled={!isActive && from === null}
          testID="player-play"
        />
        <WellButton
          symbol={SYMBOLS.next}
          label={t('controls.next')}
          size={S.playerButton}
          onPress={controller.next}
          disabled={!canMove}
          followsReadingOrder
          testID="player-next"
        />
      </View>
    </View>
  );

  return (
    <GroupedList appearance="garden" header={header} testID="player-list">
      <ListSection footer={credit}>
        <ListRow
          label={t('player.repeat')}
          value={repeat === null ? t('player.repeatOff') : t('player.repeatOn')}
          onPress={() => onOpen('repeat')}
          testID="player-repeat"
        />
        <ChoiceRow
          label={t('player.speed')}
          options={PLAYBACK_SPEEDS.map((speed) => ({
            value: String(speed),
            label: t(SPEED_KEY[speed]),
          }))}
          value={String(preferences.speed)}
          onChange={(value) => {
            const speed = Number(value);
            if (isPlaybackSpeed(speed)) controller.setSpeed(speed);
          }}
          testID="player-speed"
        />
        <ChoiceRow
          label={t('player.stop')}
          options={STOP_CHOICES.map((stop) => ({ value: stop, label: t(STOP_KEY[stop]) }))}
          value={preferences.stopAt}
          onChange={(value) => {
            if (isStopChoice(value)) controller.setStopAt(value);
          }}
          testID="player-stop"
        />
        <ListRow
          label={t('player.reciter')}
          value={t('player.change')}
          onPress={() => onOpen('reciters')}
          testID="player-reciter"
        />
        <ListRow
          label={t('player.downloads')}
          value={t('player.downloadsValue', { count: downloaded })}
          onPress={() => onOpen('downloads')}
          testID="player-downloads"
        />
      </ListSection>
    </GroupedList>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: spacing.s5,
    paddingBottom: spacing.s3,
    paddingHorizontal: layout.screenMargin,
    rowGap: spacing.s1,
  },
  art: { alignItems: 'center', marginBottom: spacing.s3 },
  progress: { marginTop: spacing.s4, marginHorizontal: spacing.s2, rowGap: spacing.s2 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: S.playerControlsGap,
    marginTop: spacing.s2,
  },
});
