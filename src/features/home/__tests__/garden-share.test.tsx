import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import { ActionSheetIOS, Alert, Pressable } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { skyStateAt } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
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

function Probe({ displayName }: { displayName: string | null }) {
  const sharing = useGardenShare({ displayName, notify: jest.fn() });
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

  it('signs the picture « Mon jardin » when no name is known (no question), then opens the share sheet', async () => {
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

  it('always puts the first name on the picture, without asking anything', async () => {
    await showLanguage('fr');
    const actionSheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions');
    const alert = jest.spyOn(Alert, 'alert');
    await render(<Probe displayName="  Omar Alami " />);
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'share' })));
    expect(screen.getByTestId('garden-share-name', HIDDEN)).toHaveTextContent('Le jardin d’Omar');
    expect(screen.getByTestId('garden-share-card', HIDDEN)).toHaveProp(
      'accessibilityLabel',
      'Le jardin d’Omar, hizb 25',
    );
    expect(actionSheet).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });
});
