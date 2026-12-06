/**
 * « La ligne avance » (planche-02, « La goutte rentre au jardin », D90): the page read behind the
 * home screen is shown counted only once the drop lands, or a moment after the screen is in front
 * again when no drop falls.
 */
import { act, renderHook } from '@testing-library/react-native';

import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';

import { DROP_HOME_MOTION } from '../config';
import { buildReadingHistory } from '../dev-preview/reading-histories';
import { buildHomeModel, type HomeReadyModel } from '../home-model';
import { useShownPages } from '../use-shown-pages';

const TODAY = parseLocalDate('2026-11-24');
const RANGES = quranStructure.hizbPageRanges();
const BASE = buildHomeModel({
  ...buildReadingHistory('thriving', TODAY, RANGES),
  today: TODAY,
  hizbPageRanges: RANGES,
});

function withPages(today: number, growing: number): HomeReadyModel {
  return {
    ...BASE,
    today: { ...BASE.today, pagesRead: today },
    growingPages: { read: growing, total: 10 },
  };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function shownFor(model: HomeReadyModel, isFocused: boolean) {
  return renderHook(
    (props: { model: HomeReadyModel; isFocused: boolean }) =>
      useShownPages(props.model, props.isFocused),
    { initialProps: { model, isFocused } },
  );
}

describe('useShownPages', () => {
  it('keeps the old count behind the reader, and moves on a moment after coming back', async () => {
    const hook = await shownFor(withPages(3, 3), true);
    await hook.rerender({ model: withPages(3, 3), isFocused: false });
    await hook.rerender({ model: withPages(4, 4), isFocused: false });
    expect(hook.result.current.shown).toEqual({ today: 3, growing: 3 });
    await hook.rerender({ model: withPages(4, 4), isFocused: true });
    expect(hook.result.current.shown).toEqual({ today: 3, growing: 3 });
    await act(() => jest.advanceTimersByTime(DROP_HOME_MOTION.withoutDropMs));
    expect(hook.result.current.shown).toEqual({ today: 4, growing: 4 });
  });

  it('waits for the drop once the glide has started, and moves on when it lands', async () => {
    const hook = await shownFor(withPages(3, 3), false);
    await hook.rerender({ model: withPages(4, 4), isFocused: false });
    await hook.rerender({ model: withPages(4, 4), isFocused: true });
    await act(() => hook.result.current.hold());
    await act(() => jest.advanceTimersByTime(DROP_HOME_MOTION.withoutDropMs * 3));
    expect(hook.result.current.shown.today).toBe(3);
    await act(() => hook.result.current.advance());
    expect(hook.result.current.shown).toEqual({ today: 4, growing: 4 });
  });

  it('shows a lower count (a new day) and changes made in front at once', async () => {
    const hook = await shownFor(withPages(5, 5), true);
    await hook.rerender({ model: withPages(0, 5), isFocused: true });
    expect(hook.result.current.shown.today).toBe(0);
    await hook.rerender({ model: withPages(1, 6), isFocused: true });
    expect(hook.result.current.shown).toEqual({ today: 1, growing: 6 });
  });

  // D122, point 8: back from the reader with a hizb finished, the home wrote « Hizb 3 : 10 pages
  // sur 10 » a moment: the count kept was the old hizb's, the title already the new one's.
  it('never keeps the count of a hizb that is no longer the one that grows', async () => {
    const inHizb = (hizb: number, today: number, growing: number): HomeReadyModel => ({
      ...withPages(today, growing),
      hizb: { ...BASE.hizb, inProgress: hizb },
    });
    const hook = await shownFor(inHizb(2, 9, 10), true);
    await hook.rerender({ model: inHizb(2, 9, 10), isFocused: false });
    await hook.rerender({ model: inHizb(3, 10, 0), isFocused: false });
    await hook.rerender({ model: inHizb(3, 10, 0), isFocused: true });
    // The day's count still waits for the moment; the hizb's is the new hizb's at once.
    expect(hook.result.current.shown).toEqual({ today: 9, growing: 0 });
    await act(() => jest.advanceTimersByTime(DROP_HOME_MOTION.withoutDropMs));
    expect(hook.result.current.shown).toEqual({ today: 10, growing: 0 });
  });
});
