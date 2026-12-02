import { useIsFocused, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { usePreloadVoiceModel } from '@/features/listening';
import { MemorialEntry, MemorialShortcut } from '@/features/memorial';
import { MemorizeShortcut, isMemorizeEnabled } from '@/features/memorize';
import { ContentsScreen, useContentsModel } from '@/features/reader';

/**
 * The Quran tab: the table of contents and its two shortcuts (« Reconnaître » is the rosette of the
 * tab bar, D89). It only composes.
 */
export default function QuranRoute() {
  const router = useRouter();
  const openPage = useCallback((page: number) => router.push(`/reader/${page}`), [router]);
  const { model, actions } = useContentsModel(openPage);
  // The tab bar mounts this tab with the home: the model loads once this tab is really in front
  // (D57), never behind the home's living garden.
  const isFocused = useIsFocused();
  usePreloadVoiceModel(isFocused);
  return (
    <ContentsScreen
      model={model}
      actions={actions}
      memorizeShortcut={
        isMemorizeEnabled() ? (
          <MemorizeShortcut onOpen={() => router.push('/memorize')} />
        ) : undefined
      }
      memorialShortcut={<MemorialShortcut onStart={() => router.push('/memorial')} />}
      memorialSection={<MemorialEntry onOpen={(id) => router.push(`/memorial/${id}`)} />}
    />
  );
}
