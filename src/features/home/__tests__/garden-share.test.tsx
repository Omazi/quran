import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import { Pressable } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { skyStateAt } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import type { NameChoice } from '@/features/gardens/share/choose-name';
import { CAPTURE_SETTLE_MS } from '@/features/gardens/share/share-image-host';

import { buildReadingHistory } from '../dev-preview/reading-histories';
import { useGardenShare, type GardenShareInput } from '../garden-share';
import { buildHomeModel } from '../home-model';

jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(), releaseCapture: jest.fn() }));

const TODAY = parseLocalDate('2026-11-24');
const RANGES = quranStructure.hizbPageRanges();
const MODEL = buildHomeModel({
  ...buildReadingHistory('thriving', TODAY, RANGES),
  today: TODAY,
  hizbPageRanges: RANGES,
});
const INPUT: GardenShareInput = {
  garden: MODEL.garden,
  tint: null,
  sky: skyStateAt(16.6),
  hizb: 25,
};
const HIDDEN = { includeHiddenElements: true } as const;

function Probe({
  displayName,
  askName,
}: {
  displayName: string | null;
  askName?: () => Promise<NameChoice>;
}) {
  const sharing = useGardenShare({ displayName, askName, notify: jest.fn() });
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="share"
        onPress={() => sharing.share(INPUT)}
      />
      {sharing.host}
    </>
  );
}

describe('« Partager » a contemplated garden (rendu 4.19)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    jest.mocked(Sharing.shareAsync).mockResolvedValue(undefined);
    jest.mocked(captureRef).mockResolvedValue('file:///cache/garden.png');
  });
  afterEach(() => jest.useRealTimers());

  it('signs the picture « Mon jardin » when the person has no name, then opens the share sheet', async () => {
    await showLanguage('fr');
    await render(<Probe displayName={null} />);
    await fireEvent.press(screen.getByRole('button', { name: 'share' }));
    expect(screen.getByTestId('garden-share-name', HIDDEN)).toHaveTextContent('Mon jardin');
    expect(screen.getByTestId('garden-share-card', HIDDEN)).toHaveProp(
      'accessibilityLabel',
      'Mon jardin, hizb 25',
    );
    await fireEvent(screen.getByTestId('share-card-host', HIDDEN), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 1, height: 1 } },
    });
    await act(async () => {
      jest.advanceTimersByTime(CAPTURE_SETTLE_MS);
    });
    await act(async () => undefined);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/garden.png',
      expect.objectContaining({ mimeType: 'image/png', dialogTitle: 'Partager mon jardin' }),
    );
  });

  it('puts the name on the picture only when the person says yes', async () => {
    await showLanguage('fr');
    await render(<Probe displayName="Omar" askName={() => Promise.resolve('without')} />);
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'share' })));
    expect(screen.getByTestId('garden-share-name', HIDDEN)).toHaveTextContent('Mon jardin');
    await render(<Probe displayName="Omar" askName={() => Promise.resolve('with')} />);
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'share' })));
    expect(screen.getByTestId('garden-share-name', HIDDEN)).toHaveTextContent('Le jardin d’Omar');
  });
});
