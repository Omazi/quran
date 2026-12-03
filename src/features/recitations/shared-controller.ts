import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import {
  createExpoRecitationPlayer,
  createRecitationAudioSession,
  createRecitationDownloads,
  deviceRecitationFiles,
  loadSurahTimings,
  recitationSilenceUri,
  sealArtworkUri,
  systemSilenceTimer,
} from '@/data/audio';
import { appSuppression } from '@/data/feedback';
import { createConnectionWatch } from '@/data/network';
import { quranStructure } from '@/data/quran';
import { getDisplayedLanguage, getTranslator } from '@/i18n';
import type { KeyValueStorage } from '@/store';

import {
  createRecitationController,
  type RecitationController,
  type RecitationSnapshot,
} from './recitation-controller';
import { surahName } from './surah-name';

function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // Loaded on first use: the tests that never listen never load the native storage.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

/** The controller of the phone: expo-audio, the private storage, the app's suppression. */
function createDeviceController(): RecitationController {
  const network = createConnectionWatch();
  return createRecitationController({
    createPlayer: () =>
      createExpoRecitationPlayer(undefined, {
        silenceUri: recitationSilenceUri,
        timer: systemSilenceTimer,
      }),
    audioSession: createRecitationAudioSession(),
    timer: systemSilenceTimer,
    suppression: appSuppression,
    // The web has no private storage of files: it streams only.
    downloads: Platform.OS === 'web' ? null : createRecitationDownloads(deviceRecitationFiles),
    structure: quranStructure,
    loadTimings: loadSurahTimings,
    storage: deviceStorageOrNull(),
    nowPlaying: (item, reciter) => {
      const t = getTranslator(getDisplayedLanguage(), 'recitations');
      const language = getDisplayedLanguage();
      return {
        title:
          item.kind === 'verse'
            ? t('bar.verse', { surah: surahName(item.verse.surah), verse: item.verse.verse })
            : t('bar.basmala', { surah: surahName(item.surah) }),
        artist: language === 'ar' ? reciter.name.arabic : reciter.name.latin,
      };
    },
    connection: network.current,
    subscribeToConnection: network.subscribe,
    artworkOf: sealArtworkUri,
  });
}

let shared: RecitationController | null = null;

/** The one controller of the app, made on first use. */
export function recitationController(): RecitationController {
  shared ??= createDeviceController();
  return shared;
}

/** For tests and the photographs: a controller of their own (null: back to the phone's). */
export function replaceRecitationController(controller: RecitationController | null): void {
  shared?.dispose();
  shared = controller;
}

/** What is heard, read again at each change. */
export function useRecitationSnapshot(): RecitationSnapshot {
  const controller = recitationController();
  useEffect(() => {
    void controller.loadPreferences();
  }, [controller]);
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
}
