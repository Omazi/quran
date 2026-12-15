/**
 * Keeps « Mon jardin » up to date (D80, recommandation.md section 6). The widget receives its
 * program 21 days ahead, so the app writes rarely: when the reading, the goal, the pauses, the
 * page to resume, the language or the garden change (at most once every two minutes while the app
 * is open), at once when the app goes to the background, and when the day changes. Nothing is
 * written before the introduction is finished: the widget then says « Ouvre Jannatuk ».
 */
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { quranStructure } from '@/data/quran';
import { getTodayProgress } from '@/domain/khatm';
import { createAppGroupFiles, type WidgetFiles } from '@/data/widgets';
import { modelOnlyGardenArt } from '@/features/garden';
import { useGardenArt, useProgression } from '@/features/gardens';
import { useToday } from '@/features/home';
import { devicePlace } from '@/features/sky-clock';
import { getDisplayedLanguage, getTranslator } from '@/i18n';
import { useAppStore } from '@/store';

import {
  WIDGET_APP_GROUP,
  WIDGET_FOLDER,
  WIDGET_PICTURE_FOLDER,
  WIDGET_SNAPSHOT_FILE,
  WIDGET_WRITE_INTERVAL_MS,
} from './config';
import type { WidgetTranslate } from './widget-snapshot';
import { writeWidgetSnapshot, type ResolvePicture } from './widget-writer';

let deviceFiles: WidgetFiles | null = null;
function getDeviceFiles(): WidgetFiles {
  deviceFiles ??= createAppGroupFiles({
    group: WIDGET_APP_GROUP,
    folder: WIDGET_FOLDER,
    snapshotFile: WIDGET_SNAPSHOT_FILE,
    pictureFolder: WIDGET_PICTURE_FOLDER,
  });
  return deviceFiles;
}

/** A bundled picture is copied out of the app by expo-asset; a downloaded one is already a file. */
const resolveDevicePicture: ResolvePicture = async (source) => {
  if (typeof source !== 'number') return source.uri;
  const asset = await Asset.fromModule(source).downloadAsync();
  return asset.localUri ?? null;
};

const translateIn =
  (language: ReturnType<typeof getDisplayedLanguage>): WidgetTranslate =>
  (namespace, key, options = {}) =>
    String(getTranslator(language, namespace)(key, options as Record<string, string>));

export interface WidgetSyncDependencies {
  readonly files?: WidgetFiles;
  readonly resolvePicture?: ResolvePicture;
  /** Defaults to the device clock. */
  readonly clock?: () => Date;
}

const systemClock = () => new Date();

/** A garden whose pictures are not on the device yet (D162): the widget draws no garden picture. */
const WAITING_ART = modelOnlyGardenArt({
  modelKey: 'pictures-coming',
  modelBytes: () => Promise.reject(new Error('The widget reads no model')),
});

export function useWidgetSync({
  files = getDeviceFiles(),
  resolvePicture = resolveDevicePicture,
  clock = systemClock,
}: WidgetSyncDependencies = {}): void {
  const isIntroductionFinished = useAppStore((state) => state.settings.onboardingCompleted);
  const isEnabled = Platform.OS === 'ios' && isIntroductionFinished;
  const journal = useAppStore((state) => state.journal);
  const dailyGoalPages = useAppStore((state) => state.settings.dailyGoalPages);
  const userSeed = useAppStore((state) => state.settings.userSeed);
  const pauses = useAppStore((state) => state.settings.pauses);
  const lastOpenedPage = useAppStore((state) => state.settings.lastOpenedPage);
  const gender = useAppStore((state) => state.settings.gender);
  const savedLanguage = useAppStore((state) => state.settings.language);
  const today = useToday(clock);
  const progression = useProgression();
  // D162: the pictures of the person's level, or none while they are not on the device: the
  // widget then shows no garden picture rather than the first garden's.
  const garden = useGardenArt(progression?.styleId ?? null, { need: 'pictures' });
  const art = garden.art ?? WAITING_ART;

  // The last state asked for, and when the last snapshot was written.
  const write = useMemo(
    () => async () => {
      const language = getDisplayedLanguage();
      const now = clock();
      await writeWidgetSnapshot(
        {
          home: {
            journal,
            settings: { dailyGoalPages, userSeed, pauses, lastOpenedPage },
            today,
            hizbPageRanges: quranStructure.hizbPageRanges(),
          },
          now,
          place: devicePlace(now),
          language,
          gender,
          translate: translateIn(language),
          art,
        },
        { files, resolvePicture },
      );
    },
    // `savedLanguage` is not read: a new language is what asks for a new snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      journal,
      dailyGoalPages,
      userSeed,
      pauses,
      lastOpenedPage,
      gender,
      savedLanguage,
      today,
      art,
      files,
      resolvePicture,
      clock,
    ],
  );
  const latest = useRef(write);
  useEffect(() => {
    latest.current = write;
  }, [write]);
  const lastWrittenAt = useRef<number | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The goal reached is told at once (the gauge fills, « Objectif atteint »).
  const goalReached = useMemo(() => {
    try {
      return getTodayProgress(journal, today, dailyGoalPages).goalReached;
    } catch {
      return false;
    }
  }, [journal, today, dailyGoalPages]);
  const writtenGoalReached = useRef<boolean | null>(null);

  // A change: at once if nothing was written for two minutes, else at the end of the two minutes.
  useEffect(() => {
    if (!isEnabled) return undefined;
    const run = () => {
      if (pending.current !== null) clearTimeout(pending.current);
      pending.current = null;
      lastWrittenAt.current = Date.now();
      writtenGoalReached.current = goalReached;
      void latest.current();
    };
    const since = lastWrittenAt.current === null ? Infinity : Date.now() - lastWrittenAt.current;
    if (since >= WIDGET_WRITE_INTERVAL_MS || writtenGoalReached.current !== goalReached) run();
    // Else the write already planned, or a new one, takes the latest state when it runs.
    else pending.current ??= setTimeout(run, WIDGET_WRITE_INTERVAL_MS - since);
    return undefined;
  }, [isEnabled, write, goalReached]);

  // Going to the background writes at once, whatever the two minutes say.
  useEffect(() => {
    if (!isEnabled) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      if (pending.current !== null) clearTimeout(pending.current);
      pending.current = null;
      lastWrittenAt.current = Date.now();
      void latest.current();
    });
    return () => subscription.remove();
  }, [isEnabled]);

  useEffect(
    () => () => {
      if (pending.current !== null) clearTimeout(pending.current);
    },
    [],
  );
}
