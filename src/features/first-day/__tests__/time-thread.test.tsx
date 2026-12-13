/**
 * The thread of time in both writing directions (D152). The simulator showed the Arabic thread
 * mirrored (Hizb 1 on the right, the fill from the right) but without its knob: the knob was laid
 * from `left: 0`, which React Native swaps to the right edge in a right-to-left layout
 * (`I18nManager.doLeftAndRightSwapInRTL`), then moved by a translation that a layout never mirrors,
 * so it was pushed past the right edge of the screen. The web export does not mirror Arabic: only
 * a test can see this.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nManager, StyleSheet } from 'react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { shareOfHizb } from '../story';
import { knobCentreX, threadShareAt } from '../thread-geometry';
import { TimeThread } from '../time-thread';

const WIDTH = 362;

afterEach(async () => {
  jest.restoreAllMocks();
  await resetDeviceConditions();
});

describe('where the knob stands (D152)', () => {
  it.each([
    ['left to right', false],
    ['right to left', true],
  ])('stands on its hizb, on the screen, %s', (_name, isRightToLeft) => {
    for (const hizb of [1, 30, 40, 60]) {
      const share = shareOfHizb(hizb);
      // Hizb 1 at the leading end: the left in French, the right in Arabic (sliders.md).
      const expected = isRightToLeft ? (1 - share) * WIDTH : share * WIDTH;
      const centre = knobCentreX(share, WIDTH, isRightToLeft);
      expect(centre).toBeCloseTo(expected, 6);
      expect(centre).toBeGreaterThanOrEqual(0);
      expect(centre).toBeLessThanOrEqual(WIDTH);
    }
  });

  it.each([
    ['left to right', false],
    ['right to left', true],
  ])('follows the finger, %s: the share under the finger is where the knob goes', (_n, rtl) => {
    for (const x of [0, 40, WIDTH / 2, 300, WIDTH]) {
      const share = threadShareAt(x, WIDTH, rtl);
      expect(knobCentreX(share, WIDTH, rtl)).toBeCloseTo(x, 6);
    }
    // Forwards is towards the trailing end: to the left in Arabic.
    expect(threadShareAt(WIDTH * 0.25, WIDTH, rtl)).toBeCloseTo(rtl ? 0.75 : 0.25, 6);
  });
});

describe('the knob of the thread on the screen (D152)', () => {
  async function shown(isRightToLeft: boolean, hizb: number) {
    jest.replaceProperty(I18nManager, 'isRTL', isRightToLeft);
    await showLanguage(isRightToLeft ? 'ar' : 'fr');
    await render(
      <TimeThread
        shape="knob"
        hizb={hizb}
        onHold={jest.fn()}
        onMove={jest.fn()}
        onRelease={jest.fn()}
        onContinue={jest.fn()}
      />,
    );
    const touch = screen.getByTestId('first-day-thread-touch');
    await fireEvent(touch, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: 44 } },
    });
    return StyleSheet.flatten(screen.getByTestId('first-day-knob').props.style) as {
      left?: number;
      start?: number;
    };
  }

  it.each([
    ['left to right', false],
    ['right to left', true],
  ])('is laid from its start edge, never its left one, %s', async (_name, isRightToLeft) => {
    const style = await shown(isRightToLeft, 40);
    // `left` is swapped to the right edge in Arabic while the translation is not: never `left`.
    expect(style.left).toBeUndefined();
    expect(style.start).toBe(0);
    // The translation itself is `knobShift` (above): the jest stand-in of Reanimated computes an
    // animated style once, before the thread has its width, so its value is not read here.
  });
});
