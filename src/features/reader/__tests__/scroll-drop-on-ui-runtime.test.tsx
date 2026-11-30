/**
 * The reader's scroll drop with its worklets run as the UI runtime of a device runs them (D92).
 *
 * The owner's iPhone (TestFlight of df0b227, reader, 30 November 2026) caught, through the D71
 * guard: « ui-thread error caught (frame callback): Error: [Worklets] Tried to synchronously call a
 * Remote Function ». When a page counts while its drop follows the scroll (D65), gravity finishes
 * the drop; the end of that fall, a callback of `withTiming` run in a frame on the UI runtime,
 * asked `splashTiming()` for the splash's timing. `splashTiming` was a plain JavaScript function:
 * on the device a remote function, which throws when the UI runtime calls it. The splash never
 * played and `onLanded` (the pill's counter, the feedback) was never called. Under Jest the
 * worklet is the original closure and the same call worked: here it is rebuilt from its code
 * (`ui/test-support/ui-runtime.ts`), as on the device.
 */
import { act, render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { READER_CONFIG } from '../config';
import { splashTiming } from '../drop-overlay';
import { ScrollDropOverlay } from '../scroll-drop-overlay';
import { onUiRuntime } from '@/ui/test-support/ui-runtime';

jest.mock('react-native-reanimated', () =>
  jest.requireActual('@/ui/test-support/ui-runtime').reanimatedOnUiRuntime(),
);
jest.mock('react-native-worklets', () =>
  jest.requireActual('@/ui/test-support/ui-runtime').workletsOnUiRuntime(),
);

const FROM = { x: 300, y: 500 };
const TO = { x: 200, y: 780 };
const FALL_MS = 700;
const VIEWPORT = 844;
/** Long enough for any fall, then its splash. */
const LONG_ENOUGH_MS = 5_000;

function Reader({
  handedOff,
  onLanded,
}: {
  handedOff: readonly { readonly id: number }[];
  onLanded: (dropId: number) => void;
}) {
  const scrollOffset = useSharedValue(0);
  return (
    <ScrollDropOverlay
      dropPage={{ page: 4, end: 1200, viewportHeight: VIEWPORT }}
      scrollOffset={scrollOffset}
      from={FROM}
      to={TO}
      fallMs={FALL_MS}
      handedOff={handedOff}
      onLanded={onLanded}
    />
  );
}

describe('the reader’s scroll drop on the UI runtime (D92)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('gives the splash its timing from a worklet', () => {
    // A plain function is not rebuilt: on the device the UI runtime could only send it back.
    expect((splashTiming as { __workletHash?: number }).__workletHash).toBeDefined();
    expect(onUiRuntime(splashTiming)()).toEqual(
      expect.objectContaining({ duration: READER_CONFIG.drop.splashMs }),
    );
  });

  it('lands a drop handed to gravity, its splash and its count told, without a UI-thread error', async () => {
    const landed: number[] = [];
    const onLanded = (dropId: number) => landed.push(dropId);
    const view = await render(<Reader handedOff={[]} onLanded={onLanded} />);
    // The page counts: its drop is handed to gravity, which finishes the fall.
    await view.rerender(<Reader handedOff={[{ id: 7 }]} onLanded={onLanded} />);
    await act(async () => {
      jest.advanceTimersByTime(LONG_ENOUGH_MS);
    });
    expect(landed).toEqual([7]);
  });
});
