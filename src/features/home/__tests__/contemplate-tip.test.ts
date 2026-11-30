import { act, renderHook } from '@testing-library/react-native';

import { createMemoryStorage } from '@/data/storage/memory-storage';

import { CONTEMPLATE_TIP } from '../config';
import { useContemplateTip } from '../contemplate-tip';

describe('the tip « Appuie longuement… » (rendu 4.12; offering-help.md › Creating tips)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  async function settle() {
    await act(async () => {
      await Promise.resolve();
    });
  }

  it('shows once the garden has settled, is remembered at once, and leaves after its time', async () => {
    const storage = createMemoryStorage();
    const { result } = await renderHook(() => useContemplateTip(true, storage));
    await settle();
    expect(result.current.isShown).toBe(false);
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs));
    expect(result.current.isShown).toBe(true);
    await settle();
    expect(await storage.getItem(CONTEMPLATE_TIP.storageKey)).toBe('1');
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.visibleMs));
    expect(result.current.isShown).toBe(false);
  });

  it('never shows to someone who has seen it', async () => {
    const storage = createMemoryStorage();
    await storage.setItem(CONTEMPLATE_TIP.storageKey, '1');
    const { result } = await renderHook(() => useContemplateTip(true, storage));
    await settle();
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs * 2));
    expect(result.current.isShown).toBe(false);
  });

  it('waits while the screen is not eligible (day one, another tab), and a retire ends it', async () => {
    const storage = createMemoryStorage();
    const { result, rerender } = await renderHook(
      ({ eligible }: { eligible: boolean }) => useContemplateTip(eligible, storage),
      { initialProps: { eligible: false } },
    );
    await settle();
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs * 2));
    expect(result.current.isShown).toBe(false);
    await rerender({ eligible: true });
    await act(async () => jest.advanceTimersByTime(CONTEMPLATE_TIP.delayMs));
    expect(result.current.isShown).toBe(true);
    await act(async () => result.current.retire());
    expect(result.current.isShown).toBe(false);
  });
});
