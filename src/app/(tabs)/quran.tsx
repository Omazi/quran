import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useOpenRecognition, usePreloadVoiceModel } from '@/features/listening';
import { MemorialEntry } from '@/features/memorial';
import { MemorizeSection, isMemorizeEnabled } from '@/features/memorize';
import { ContentsScreen, useContentsModel } from '@/features/reader';

/** The Quran tab: the table of contents. It only composes. */
export default function QuranRoute() {
  const router = useRouter();
  const openPage = useCallback((page: number) => router.push(`/reader/${page}`), [router]);
  const { model, actions } = useContentsModel(openPage);
  const openRecognition = useOpenRecognition();
  usePreloadVoiceModel();
  return (
    <ContentsScreen
      model={model}
      actions={actions}
      onRecognize={openRecognition}
      memorizeSection={
        isMemorizeEnabled() ? (
          <MemorizeSection
            onOpen={() => router.push('/memorize')}
            onResume={(surah) => router.push(`/memorize/${surah}`)}
          />
        ) : undefined
      }
      memorialSection={
        <MemorialEntry
          onStart={() => router.push('/memorial')}
          onOpen={(id) => router.push(`/memorial/${id}`)}
        />
      }
    />
  );
}
