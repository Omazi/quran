import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { VerseRef } from '@/domain/quran';
import { useColors } from '@/ui';

import { DownloadsView } from './downloads-view';
import type { ListenView } from './listen-href';
import { PlayerView } from './player-view';
import { RecitersView } from './reciters-view';
import { RepeatView } from './repeat-view';
import { recitationController, useRecitationSnapshot } from './shared-controller';

export interface ListenSheetScreenProps {
  readonly initialView: ListenView;
  /** The verse to listen from once a reciter is chosen (the reader's first « Écouter »). */
  readonly from: VerseRef | null;
  readonly onClose: () => void;
}

/**
 * The listening sheet (D103): one system sheet over the reader whose content changes in place —
 * the reciters, the player, « Répéter », the downloads — instead of a sheet over a sheet
 * (sheets.md › Best practices: display only one sheet at a time; the mockup's own note). A view
 * reached from another has a back button (sheets.md › Anatomy).
 */
export function ListenSheetScreen({ initialView, from, onClose }: ListenSheetScreenProps) {
  const colors = useColors();
  const controller = recitationController();
  const snapshot = useRecitationSnapshot();
  const [views, setViews] = useState<readonly ListenView[]>([initialView]);
  const view = views[views.length - 1] ?? initialView;
  const canGoBack = views.length > 1;
  const open = (next: ListenView) => setViews((shown) => [...shown, next]);
  const back = () => setViews((shown) => (shown.length > 1 ? shown.slice(0, -1) : shown));
  const reciterId = snapshot.reciter?.id ?? snapshot.preferences.reciterId;
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]} testID="listen-sheet">
      {view === 'reciters' || (view !== 'player' && reciterId === null) ? (
        <RecitersView
          snapshot={snapshot}
          controller={controller}
          from={from}
          canGoBack={canGoBack}
          onBack={back}
          onClose={canGoBack ? back : onClose}
        />
      ) : view === 'player' ? (
        <PlayerView snapshot={snapshot} controller={controller} from={from} onOpen={open} />
      ) : view === 'repeat' ? (
        <RepeatView
          snapshot={snapshot}
          controller={controller}
          from={from}
          canGoBack={canGoBack}
          onBack={back}
          onClose={onClose}
        />
      ) : reciterId === null ? null : (
        <DownloadsView
          snapshot={snapshot}
          controller={controller}
          reciterId={reciterId}
          canGoBack={canGoBack}
          onBack={back}
          onClose={onClose}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
