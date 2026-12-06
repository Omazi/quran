/**
 * The bubble on « Réciter » points at it (D120; mockup `decouverte-voix-fr.jpg`, `.tip::after`):
 * a small point under the bubble, over the middle of « Réciter » wherever the bar puts it (with its
 * word, or its symbol alone on a narrow iPhone), on the trailing side, so mirrored in Arabic
 * (popovers.md › Position popovers appropriately: the arrow points as directly as possible to the
 * element it is about).
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { readerShapes } from '@/ui';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { READER_CONFIG } from '../config';
import { ReaderBottomBar } from '../reader-chrome';
import { VoiceBubble } from '../voice-bubble';

const { width: POINTER_WIDTH } = READER_CONFIG.discoveries.bubblePointer;

beforeEach(async () => {
  setDeviceConditions({ os: 'ios', fontScale: 1 });
  await showLanguage('fr');
});
afterEach(resetDeviceConditions);

describe('the bubble on « Réciter »', () => {
  it.each([false, true])(
    'points at the middle of « Réciter », from the trailing edge (RTL %s)',
    async (rightToLeft) => {
      setDeviceConditions({ os: 'ios', fontScale: 1, rightToLeft });
      await render(
        <VoiceBubble
          bottom={100}
          isMotionReduced={false}
          onDismiss={jest.fn()}
          pointerFromEnd={68}
        />,
      );
      const pointer = screen.getByTestId('reader-voice-bubble-pointer', {
        includeHiddenElements: true,
      });
      const style = styleOf(pointer);
      // A logical edge: the same style is the left side in Arabic.
      expect(style.marginEnd).toBe(68 - POINTER_WIDTH / 2);
      expect(style.marginRight).toBeUndefined();
      expect(style.alignSelf).toBe('flex-end');
      // Decoration: VoiceOver has the bubble's sentence.
      expect(screen.queryByTestId('reader-voice-bubble-pointer')).toBeNull();
    },
  );

  it('points at a symbol-only « Réciter » when the bar has not said where it is', async () => {
    await render(<VoiceBubble bottom={100} isMotionReduced={false} onDismiss={jest.fn()} />);
    const pointer = screen.getByTestId('reader-voice-bubble-pointer', {
      includeHiddenElements: true,
    });
    expect(styleOf(pointer).marginEnd).toBe(
      readerShapes.glassBarPadding + readerShapes.glassBarButton / 2 - POINTER_WIDTH / 2,
    );
  });

  it('is told by the bar where the middle of « Réciter » is, from its trailing edge', async () => {
    const onReciteCenterFromEnd = jest.fn();
    await render(
      <ReaderBottomBar
        isVisible
        bottom={0}
        todayPages={1}
        goalPages={5}
        onListen={jest.fn()}
        onListenToReciter={jest.fn()}
        isMotionReduced={false}
        onReciteCenterFromEnd={onReciteCenterFromEnd}
      />,
    );
    await fireEvent(screen.getByTestId('reader-listen'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 120, height: 48 } },
    });
    expect(onReciteCenterFromEnd).toHaveBeenLastCalledWith(readerShapes.glassBarPadding + 60);
  });
});
