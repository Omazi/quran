/**
 * The sheet of a finished hizb waits for the garden's moment (D111): back from the reader, the
 * drop falls, the element is finished in front of the person, then the sheet rises.
 */
import { act, renderHook } from '@testing-library/react-native';

import type { Arrival } from '../arrival';
import { ARRIVAL_HOLD, useArrivalAfterMoment } from '../arrival-hold';

const ARRIVAL = { hizb: 1, element: { hizb: 1 }, next: null } as unknown as Arrival;

interface Props {
  arrival: Arrival | null;
  isFocused: boolean;
  isMotionReduced: boolean;
}

async function hold(initial: Props) {
  const view = await renderHook((props: Props) => useArrivalAfterMoment(props), {
    initialProps: initial,
  });
  return view;
}

describe('the sheet of a finished hizb after the garden’s moment', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows at once an arrival that comes while the screen is in front', async () => {
    const view = await hold({ arrival: null, isFocused: true, isMotionReduced: false });
    await view.rerender({ arrival: ARRIVAL, isFocused: true, isMotionReduced: false });
    expect(view.result.current.arrival).toBe(ARRIVAL);
  });

  it('holds an arrival earned behind the reader until the moment has played, then a breath', async () => {
    const view = await hold({ arrival: null, isFocused: false, isMotionReduced: false });
    await view.rerender({ arrival: ARRIVAL, isFocused: false, isMotionReduced: false });
    expect(view.result.current.arrival).toBeNull();
    await view.rerender({ arrival: ARRIVAL, isFocused: true, isMotionReduced: false });
    expect(view.result.current.arrival).toBeNull();
    // The camera leaves for what grows: the sheet waits, however long the moment is.
    await act(async () => view.result.current.onGardenMoment(true));
    await act(async () => jest.advanceTimersByTime(ARRIVAL_HOLD.withoutMomentMs * 2));
    expect(view.result.current.arrival).toBeNull();
    await act(async () => view.result.current.onGardenMoment(false));
    await act(async () => jest.advanceTimersByTime(ARRIVAL_HOLD.afterMomentMs - 1));
    expect(view.result.current.arrival).toBeNull();
    await act(async () => jest.advanceTimersByTime(1));
    expect(view.result.current.arrival).toBe(ARRIVAL);
  });

  it('never waits for a moment that does not come', async () => {
    const view = await hold({ arrival: ARRIVAL, isFocused: false, isMotionReduced: false });
    await view.rerender({ arrival: ARRIVAL, isFocused: true, isMotionReduced: false });
    await act(async () => jest.advanceTimersByTime(ARRIVAL_HOLD.withoutMomentMs - 1));
    expect(view.result.current.arrival).toBeNull();
    await act(async () => jest.advanceTimersByTime(1));
    expect(view.result.current.arrival).toBe(ARRIVAL);
  });

  it('rises sooner with Reduce Motion, which has no moment to wait for', async () => {
    const view = await hold({ arrival: ARRIVAL, isFocused: false, isMotionReduced: true });
    await view.rerender({ arrival: ARRIVAL, isFocused: true, isMotionReduced: true });
    await act(async () => jest.advanceTimersByTime(ARRIVAL_HOLD.reducedMs));
    expect(view.result.current.arrival).toBe(ARRIVAL);
    expect(ARRIVAL_HOLD.reducedMs).toBeLessThan(ARRIVAL_HOLD.withoutMomentMs);
  });

  it('lets go of a dismissed arrival, and holds the next one anew', async () => {
    const view = await hold({ arrival: ARRIVAL, isFocused: true, isMotionReduced: false });
    expect(view.result.current.arrival).toBe(ARRIVAL);
    await view.rerender({ arrival: null, isFocused: true, isMotionReduced: false });
    expect(view.result.current.arrival).toBeNull();
    const next = { ...ARRIVAL, hizb: 2 } as Arrival;
    await view.rerender({ arrival: null, isFocused: false, isMotionReduced: false });
    await view.rerender({ arrival: next, isFocused: false, isMotionReduced: false });
    await view.rerender({ arrival: next, isFocused: true, isMotionReduced: false });
    expect(view.result.current.arrival).toBeNull();
  });
});
