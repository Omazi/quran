import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { State } from 'react-native-gesture-handler';

import { slotAt, waterHalfWidths, WaterCanal, type CanalSlot } from '../components/water-canal';
import { canalShape } from '../tokens';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
} from '../test-support/environment';

afterEach(resetDeviceConditions);

// The week of the mockup: 10, 10, 11, 10, 9, 1, 3 pages, today is Sunday, Wednesday the best day.
const PAGES = [10, 10, 11, 10, 9, 1, 3];
const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const slots: CanalSlot[] = PAGES.map((pages, index) => ({
  key: `day-${index}`,
  pages,
  isFuture: false,
  caption: LETTERS[index] ?? '',
  value: String(pages),
}));
const WIDTH = 350;
const COLUMN = WIDTH / 7;

function renderCanal(props: Partial<Parameters<typeof WaterCanal>[0]> = {}) {
  const onSelect = jest.fn();
  return render(
    <WaterCanal
      slots={slots}
      width={WIDTH}
      todayIndex={6}
      bestIndex={2}
      selectedIndex={null}
      onSelect={onSelect}
      accessibilityLabel="Les pages de chaque jour"
      accessibilityValue="Dimanche 6 décembre, 3 pages"
      testID="canal"
      {...props}
    />,
  ).then(() => onSelect);
}

describe('slotAt › the day under the finger', () => {
  it('finds the slab under a point, from the leading edge', () => {
    expect(slotAt(0, WIDTH, 7, false)).toBe(0);
    expect(slotAt(COLUMN * 1.5, WIDTH, 7, false)).toBe(1);
    expect(slotAt(WIDTH - 1, WIDTH, 7, false)).toBe(6);
  });

  it('keeps to the canal when the finger slides past its ends', () => {
    expect(slotAt(-40, WIDTH, 7, false)).toBe(0);
    expect(slotAt(WIDTH + 40, WIDTH, 7, false)).toBe(6);
  });

  it('counts from the right in Arabic: the first day is on the right', () => {
    expect(slotAt(WIDTH - 1, WIDTH, 7, true)).toBe(0);
    expect(slotAt(1, WIDTH, 7, true)).toBe(6);
  });
});

describe('waterHalfWidths › the water widens with the pages', () => {
  it('gives the fullest day the whole width between the banks, a day of one page a thread', () => {
    const halves = waterHalfWidths(PAGES);
    const inner = canalShape.height - 2 * canalShape.coping;
    expect(halves[2]).toBeCloseTo(inner / 2 - 1);
    expect(halves[5]).toBeGreaterThanOrEqual(canalShape.minHalfWidth);
    expect(halves[5]).toBeLessThan(halves[6] ?? 0);
    expect(halves[0]).toBe(halves[1]);
  });

  it('has no water on a day without a page', () => {
    expect(waterHalfWidths([0, 4, 0])).toEqual([0, expect.any(Number), 0]);
    expect(waterHalfWidths([0, 0])).toEqual([0, 0]);
  });
});

describe('WaterCanal', () => {
  it('opens today up to its drop, in the middle of the day', async () => {
    await renderCanal();
    const drop = screen.getByTestId('canal-drop', { includeHiddenElements: true });
    expect(drop.props.cx).toBeCloseTo(COLUMN * 6.5);
  });

  it('marks the best day with a gold star above it, and hides it while a day is held', async () => {
    await renderCanal();
    expect(screen.getByTestId('canal-star', { includeHiddenElements: true })).toBeTruthy();
    await renderCanal({ selectedIndex: 1 });
    expect(screen.queryByTestId('canal-star', { includeHiddenElements: true })).toBeNull();
  });

  it('pales every slab but the one held, and its letters and pages', async () => {
    await renderCanal({ selectedIndex: 1 });
    expect(screen.queryByTestId('canal-dim-1', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('canal-dim-0', { includeHiddenElements: true }).props.opacity).toBe(
      canalShape.dimOpacity,
    );
    expect(
      screen.getByTestId('canal-caption-0', { includeHiddenElements: true }).props.style,
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ opacity: canalShape.dimCaptionOpacity })]),
    );
  });

  it('writes the letter and the pages under each day, hidden from VoiceOver', async () => {
    await renderCanal();
    expect(screen.getAllByText('L', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getAllByText('11', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.queryByText('11')).toBeNull();
  });

  it('has no frame: both ends fade into the paper', async () => {
    await renderCanal();
    const fade = screen.getByTestId('canal-fade', { includeHiddenElements: true });
    expect(fade).toBeTruthy();
  });

  it('mirrors in Arabic: the drop of today on the left, without a left or right of its own', async () => {
    setDeviceConditions({ rightToLeft: true });
    await renderCanal();
    const drop = screen.getByTestId('canal-drop', { includeHiddenElements: true });
    expect(drop.props.cx).toBeCloseTo(WIDTH - COLUMN * 6.5);
    expect(directionDependentStyles(screen.getByTestId('canal'))).toEqual([]);
  });

  it('holds each day the finger slides over, then lets go when it lifts', async () => {
    // A testID of its own: the gesture registry of the test keeps the canals of earlier tests.
    const onSelect = await renderCanal({ testID: 'canal-slides' });
    fireGestureHandler(getByGestureTestId('canal-slides-slide'), [
      { state: State.BEGAN, x: COLUMN * 0.5 },
      { state: State.ACTIVE, x: COLUMN * 1.5 },
      { state: State.ACTIVE, x: COLUMN * 2.5 },
      { state: State.END, x: COLUMN * 2.5 },
    ]);
    expect(onSelect.mock.calls.map(([index]) => index)).toEqual([1, 2, null]);
  });

  it('lets go when the finger lifts, though the screen drew the day held in between', async () => {
    const calls: (number | null)[] = [];
    function Held() {
      const [selected, setSelected] = useState<number | null>(null);
      return (
        <WaterCanal
          slots={slots}
          width={WIDTH}
          todayIndex={6}
          bestIndex={2}
          selectedIndex={selected}
          onSelect={(index) => {
            calls.push(index);
            setSelected(index);
          }}
          accessibilityLabel="Les pages de chaque jour"
          accessibilityValue="—"
          testID="canal-held"
        />
      );
    }
    await render(<Held />);
    // The events one by one, as the phone sends them: the finger rests still on Tuesday while the
    // screen draws it held, then lifts (the test kit would end each burst of events by itself).
    const send = (event: Record<string, unknown>) => {
      const gesture = getByGestureTestId('canal-held-slide') as unknown as {
        handlerTag: number;
        detectorCallbacks: { jsEventHandler: (event: Record<string, unknown>) => void };
      };
      gesture.detectorCallbacks.jsEventHandler({ handlerTag: gesture.handlerTag, ...event });
    };
    const at = { x: COLUMN * 1.5, y: 0, translationX: 0, translationY: 0 };
    await act(async () => {
      send({ oldState: State.UNDETERMINED, state: State.BEGAN, handlerData: at });
      send({ oldState: State.BEGAN, state: State.ACTIVE, handlerData: at });
    });
    await act(async () => {
      send({ oldState: State.ACTIVE, state: State.END, handlerData: at });
    });
    expect(calls).toEqual([1, null]);
  });

  it('never holds a day still to come', async () => {
    const week = slots.map((slot, index) => ({ ...slot, isFuture: index > 3 }));
    const onSelect = await renderCanal({ slots: week, todayIndex: 3, testID: 'canal-future' });
    fireGestureHandler(getByGestureTestId('canal-future-slide'), [
      { state: State.BEGAN, x: COLUMN * 5.5 },
      { state: State.ACTIVE, x: COLUMN * 6.5 },
      { state: State.END, x: COLUMN * 6.5 },
    ]);
    expect(onSelect.mock.calls.map(([index]) => index)).toEqual([3, null]);
  });
  // Last: its accessibility action leaves the gesture registry of the test file unsettled.
  it('is one adjustable element for VoiceOver, its value the day said, moved one day at a time', async () => {
    const onSelect = await renderCanal({ selectedIndex: null });
    const canal = screen.getByRole('adjustable', { name: 'Les pages de chaque jour' });
    expect(canal.props.accessibilityValue).toEqual({ text: 'Dimanche 6 décembre, 3 pages' });
    fireEvent(canal, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onSelect).toHaveBeenLastCalledWith(5);
    // Nothing comes after today.
    fireEvent(canal, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onSelect).toHaveBeenLastCalledWith(6);
  });
});
