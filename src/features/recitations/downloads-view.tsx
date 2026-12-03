import { useEffect, useRef } from 'react';
import { Alert, FlatList, StyleSheet, Switch, View } from 'react-native';

import { reciterById, type ReciterId } from '@/domain/audio';
import { quranStructure } from '@/data/quran';
import { useGenderedTranslation } from '@/features/gender';
import { getDisplayedLanguage } from '@/i18n';
import {
  ActionButton,
  AppText,
  Icon,
  ProgressThread,
  confirmAction,
  layout,
  ltrFigure,
  radius,
  recitationShapes,
  spacing,
  stateOpacity,
  useColors,
  useElevation,
  useReducedMotion,
  useSafeInsets,
} from '@/ui';

import { downloadRow, type DownloadAction } from './download-row';
import { ArabicName, SealOf, SYMBOLS, WellButton } from './parts';
import type { RecitationController, RecitationSnapshot } from './recitation-controller';
import { SheetHeader } from './sheet-header';
import { surahName } from './surah-name';

const S = recitationShapes;
const BYTES_PER_MEGABYTE = 1024 * 1024;

const ACTION_SYMBOL = {
  download: SYMBOLS.download,
  pause: SYMBOLS.pauseDownload,
  cancel: SYMBOLS.cancel,
  resume: SYMBOLS.resume,
  delete: SYMBOLS.downloaded,
} as const;

const ACTION_LABEL: Record<DownloadAction, string> = {
  download: 'downloads.download',
  pause: 'downloads.cancel',
  cancel: 'downloads.cancel',
  resume: 'downloads.resume',
  delete: 'downloads.delete',
};

/**
 * The downloads of a reciter (maquette `downloads`, `downloads-offline`, D103, rule 9): the seal and
 * the names, how many surahs are on the phone (no weight: EveryAyah does not publish the size of
 * its files), « Tout le Coran », then the 114 surahs one under the other, each with its state in
 * words and its one button (progress-indicators.md › Best practices: a determinate water line, a
 * way to halt), and the switch « Wi-Fi seulement » in its row (toggles.md › Mobile). Offline, a
 * band says what still works, and what is not on the phone steps back. On mobile data with
 * « Wi-Fi seulement », a band says the downloads wait and how to start them now, with a button
 * that brings the switch into view (D103, finishings of 3 December: the network is read by
 * expo-network).
 */
export function DownloadsView({
  snapshot,
  controller,
  reciterId,
  canGoBack,
  onBack,
  onClose,
}: {
  snapshot: RecitationSnapshot;
  controller: RecitationController;
  reciterId: ReciterId;
  canGoBack: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  const { t } = useGenderedTranslation('recitations');
  const { t: common } = useGenderedTranslation('common');
  const colors = useColors();
  const shadow = useElevation('card');
  const insets = useSafeInsets();
  const reciter = reciterById(reciterId);
  const isArabic = getDisplayedLanguage() === 'ar';
  const statuses = controller.surahStatuses(reciterId);
  const downloaded = statuses.filter((status) => status.state === 'downloaded').length;
  const isOffline = snapshot.isOffline;
  const { waiting, noRoom } = snapshot.downloads;
  const allDone = downloaded === quranStructure.surahs.length;
  const isReducedMotion = useReducedMotion();
  const list = useRef<FlatList<(typeof quranStructure.surahs)[number]>>(null);
  const isWaitingForWifi = waiting === 'wifi' && !isOffline;
  const wifiWaitBody = t(
    snapshot.connection === 'cellular' ? 'downloads.wifiWaitCellular' : 'downloads.wifiWaitUnknown',
  );

  // The phone has not the room (rule 12): an alert says what is missing (alerts.md › Best
  // practices: for important information people must act on).
  useEffect(() => {
    if (noRoom === null) return;
    Alert.alert(
      t('downloads.noRoomTitle'),
      t('downloads.noRoomBody', {
        size: t('downloads.megabytes', {
          count: Math.ceil(noRoom.missingBytes / BYTES_PER_MEGABYTE),
        }),
        surah: surahName(noRoom.job.surah),
      }),
    );
  }, [noRoom, t]);

  const act = (surah: number, action: DownloadAction) => {
    switch (action) {
      case 'download':
      case 'resume':
        controller.downloadSurah(reciterId, surah);
        return;
      case 'pause':
      case 'cancel':
        controller.cancelDownload(reciterId, surah);
        return;
      case 'delete':
        confirmAction({
          title: t('downloads.deleteTitle', { surah: surahName(surah) }),
          message: t('downloads.deleteMessage'),
          confirmLabel: t('downloads.deleteConfirm'),
          cancelLabel: common('actions.cancel'),
          isDestructive: true,
          onConfirm: () => controller.deleteSurah(reciterId, surah),
        });
        return;
    }
  };

  const header = (
    <View style={styles.header}>
      <SheetHeader
        title={t('downloads.title')}
        canGoBack={canGoBack}
        onBack={onBack}
        onClose={onClose}
      />
      {isOffline ? (
        <View
          style={[styles.offline, { backgroundColor: colors.thirstFill }]}
          accessible
          accessibilityLabel={`${t('downloads.offlineTitle')}. ${t('downloads.offlineBody')}`}
          testID="downloads-offline"
        >
          <Icon symbol={SYMBOLS.offline} textStyle="body" color="thirst" />
          <View style={styles.offlineWords}>
            <AppText variant="headline" color="thirst">
              {t('downloads.offlineTitle')}
            </AppText>
            <AppText variant="subhead">{t('downloads.offlineBody')}</AppText>
          </View>
        </View>
      ) : null}
      {isWaitingForWifi ? (
        <View
          style={[styles.offline, { backgroundColor: colors.inset }]}
          testID="downloads-wifi-wait-band"
        >
          <Icon symbol={SYMBOLS.wifi} textStyle="body" color="actionInk" />
          <View style={styles.offlineWords}>
            <View
              accessible
              accessibilityLabel={`${t('downloads.wifiWaitTitle')}. ${wifiWaitBody}`}
              testID="downloads-wifi-wait"
            >
              <AppText variant="headline">{t('downloads.wifiWaitTitle')}</AppText>
              <AppText variant="subhead">{wifiWaitBody}</AppText>
            </View>
            <ActionButton
              label={t('downloads.wifiWaitShow')}
              variant="plain"
              isCompact
              fullWidth={false}
              onPress={() => list.current?.scrollToEnd({ animated: !isReducedMotion })}
              testID="downloads-wifi-wait-show"
            />
          </View>
        </View>
      ) : null}
      <View style={styles.hero}>
        <SealOf reciter={reciter} size={S.seal.hero} />
        <View style={styles.heroWords}>
          <ArabicName name={reciter.name.arabic} variant="reciterNameHero" align="start" />
          {isArabic ? null : <AppText variant="headline">{reciter.name.latin}</AppText>}
          <AppText variant="footnote" color="inkSecondary" testID="downloads-summary">
            {t('downloads.summary', { count: downloaded })}
          </AppText>
        </View>
      </View>
      <View style={styles.margin}>
        <ActionButton
          label={allDone ? t('downloads.allDone') : t('downloads.all')}
          symbol={SYMBOLS.download}
          variant="tonal"
          disabled={allDone || isOffline}
          onPress={() => controller.downloadAll(reciterId)}
          testID="downloads-all"
        />
      </View>
    </View>
  );

  const footer = (
    <View
      style={[
        styles.margin,
        styles.wifiCard,
        {
          backgroundColor: colors.card,
          boxShadow: shadow,
          marginBottom: insets.bottom + spacing.s5,
        },
      ]}
    >
      <Icon symbol={SYMBOLS.wifi} textStyle="body" color="actionInk" />
      <AppText variant="body" style={styles.wifiLabel}>
        {t('downloads.wifiOnly')}
      </AppText>
      <Switch
        value={snapshot.preferences.wifiOnly}
        onValueChange={controller.setWifiOnly}
        accessibilityLabel={t('downloads.wifiOnly')}
        testID="downloads-wifi-only"
      />
    </View>
  );

  return (
    <FlatList
      ref={list}
      testID="downloads"
      data={quranStructure.surahs}
      keyExtractor={(info) => String(info.surah)}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      initialNumToRender={12}
      renderItem={({ item: info, index }) => {
        const status = statuses[index] ?? { state: 'absent' as const };
        const row = downloadRow(status, { isOffline, waiting });
        const name = surahName(info.surah);
        const isFirst = index === 0;
        const isLast = index === quranStructure.surahs.length - 1;
        const line = row.line === null ? null : t(row.line.key, { percent: row.line.percent });
        return (
          <View
            style={[
              styles.margin,
              styles.row,
              { backgroundColor: colors.card },
              isFirst && styles.rowFirst,
              isLast && styles.rowLast,
              !isLast && { borderBottomColor: colors.hairline },
              !isLast && styles.rowRule,
              row.tone === 'faded' && styles.faded,
            ]}
            testID={`downloads-surah-${info.surah}`}
          >
            <AppText
              variant="subhead"
              emphasized
              color="goldInk"
              align="center"
              style={[styles.number, ltrFigure]}
            >
              {info.surah}
            </AppText>
            <View style={styles.rowWords}>
              {isArabic ? (
                <ArabicName name={name} variant="reciterName" align="start" />
              ) : (
                <AppText variant="headline">{name}</AppText>
              )}
              {line === null ? null : (
                <AppText
                  variant="footnote"
                  emphasized={row.tone === 'ok' || row.tone === 'hold'}
                  color={row.tone === 'ok' ? 'ok' : row.tone === 'hold' ? 'thirst' : 'inkSecondary'}
                  testID={`downloads-surah-${info.surah}-state`}
                >
                  {line}
                </AppText>
              )}
              {row.progress === null ? null : (
                <ProgressThread
                  value={{ kind: 'continuous', progress: row.progress }}
                  weight="thin"
                  isGoldWhenComplete={false}
                  tone={isOffline ? 'dry' : 'water'}
                  accessibilityLabel={name}
                  accessibilityValue={line ?? ''}
                  style={styles.rowThread}
                />
              )}
            </View>
            <WellButton
              symbol={ACTION_SYMBOL[row.action]}
              label={t(ACTION_LABEL[row.action], { surah: name })}
              onPress={() => act(info.surah, row.action)}
              disabled={!row.isActionEnabled}
              color={
                row.action === 'delete' ? 'ok' : row.action === 'download' ? 'actionInk' : 'ink'
              }
              testID={`downloads-surah-${info.surah}-${row.action}`}
            />
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: spacing.s5, rowGap: spacing.s4, paddingBottom: spacing.s4 },
  margin: { marginHorizontal: layout.screenMargin },
  offline: {
    marginHorizontal: layout.screenMargin,
    flexDirection: 'row',
    gap: spacing.s3,
    padding: spacing.s4,
    borderRadius: radius.m,
  },
  offlineWords: { flex: 1, rowGap: spacing.s1 / 2 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4,
    marginHorizontal: layout.screenMargin,
  },
  heroWords: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    minHeight: layout.touchTarget + spacing.s4,
    paddingVertical: spacing.s2,
    paddingStart: spacing.s3,
    paddingEnd: spacing.s2,
  },
  rowFirst: { borderTopStartRadius: radius.m, borderTopEndRadius: radius.m },
  rowLast: { borderBottomStartRadius: radius.m, borderBottomEndRadius: radius.m },
  rowRule: { borderBottomWidth: StyleSheet.hairlineWidth },
  number: { width: S.surahNumberWidth },
  rowWords: { flex: 1, minWidth: 0 },
  rowThread: { marginTop: spacing.s2 },
  faded: { opacity: stateOpacity.disabled },
  wifiCard: {
    marginTop: spacing.s4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    minHeight: layout.touchTarget + spacing.s4,
    paddingHorizontal: spacing.s4,
    borderRadius: radius.m,
  },
  wifiLabel: { flex: 1 },
});
