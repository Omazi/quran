/**
 * What the reader says once (D114): the sheet « Tu lis l'arabe ? » at its first opening, and the
 * bubble on « Réciter » after the first page counted. One at a time, each once, never over
 * something else, and remembered across a restart.
 */
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createMemoryStorage } from '@/data/storage/memory-storage';
import { DiscoveryLogProvider } from '@/features/discoveries';
import { createDiscoveryLog } from '@/store';

import { READER_CONFIG } from '../config';
import { useReaderDiscoveries, type ReaderDiscoveriesInput } from '../use-reader-discoveries';

const { sheetDelayMs, bubbleDelayMs, bubbleVisibleMs } = READER_CONFIG.discoveries;

const READY: ReaderDiscoveriesInput = {
  isReady: true,
  isFree: true,
  hasReadAPage: false,
  isArabicPhone: false,
  hasChosenPhonetics: false,
  isScreenReaderOn: false,
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function settle() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function open(input: Partial<ReaderDiscoveriesInput>, storage = createMemoryStorage()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <DiscoveryLogProvider log={createDiscoveryLog(storage)}>{children}</DiscoveryLogProvider>
  );
  const view = await renderHook((props: ReaderDiscoveriesInput) => useReaderDiscoveries(props), {
    initialProps: { ...READY, ...input },
    wrapper,
  });
  await settle();
  return {
    ...view,
    storage,
    advance: (ms: number) => act(async () => jest.advanceTimersByTime(ms)),
  };
}

describe('« Tu lis l’arabe ? » at the first opening', () => {
  it('comes once the page is there, and is remembered as soon as it shows', async () => {
    const { result, advance, storage } = await open({});
    expect(result.current.layer).toBeNull();
    await advance(sheetDelayMs);
    expect(result.current.layer).toBe('sheet');
    await settle();
    expect(await createDiscoveryLog(storage).has('reads-arabic-sheet')).toBe(true);
  });

  it('is not asked on a phone in Arabic: the Arabic alone, set later', async () => {
    const { result, advance } = await open({ isArabicPhone: true });
    await advance(sheetDelayMs * 3);
    expect(result.current.layer).toBeNull();
  });

  it('is not asked of someone who already chose how the phonetics show', async () => {
    const { result, advance } = await open({ hasChosenPhonetics: true });
    await advance(sheetDelayMs * 3);
    expect(result.current.layer).toBeNull();
  });

  it('waits for the page to be drawn, and for the reader to be free of anything else', async () => {
    const { result, advance, rerender } = await open({ isReady: false });
    await advance(sheetDelayMs * 3);
    expect(result.current.layer).toBeNull();
    await rerender({ ...READY, isFree: false });
    await advance(sheetDelayMs * 3);
    expect(result.current.layer).toBeNull();
    await rerender(READY);
    await advance(sheetDelayMs);
    expect(result.current.layer).toBe('sheet');
  });

  it('closes when it is dismissed, and does not come back in the same visit', async () => {
    const { result, advance } = await open({});
    await advance(sheetDelayMs);
    await act(async () => result.current.closeSheet());
    expect(result.current.layer).toBeNull();
    await advance(sheetDelayMs * 5);
    expect(result.current.layer).toBeNull();
  });

  it('never comes again after a restart', async () => {
    const storage = createMemoryStorage();
    const first = await open({}, storage);
    await first.advance(sheetDelayMs);
    await settle();
    // A new reader on the same storage: what a restart gives.
    const second = await open({}, storage);
    await second.advance(sheetDelayMs * 3);
    expect(second.result.current.layer).toBeNull();
  });
});

describe('the bubble on « Réciter »', () => {
  it('never comes before a page has been read', async () => {
    const { result, advance } = await open({ isArabicPhone: true, hasReadAPage: false });
    await advance(bubbleDelayMs * 5);
    expect(result.current.layer).toBeNull();
  });

  it('comes after the first page counted, and is remembered as soon as it shows', async () => {
    const { result, advance, rerender, storage } = await open({ isArabicPhone: true });
    await rerender({ ...READY, isArabicPhone: true, hasReadAPage: true });
    await advance(bubbleDelayMs - 1);
    expect(result.current.layer).toBeNull();
    await advance(1);
    expect(result.current.layer).toBe('bubble');
    await settle();
    expect(await createDiscoveryLog(storage).has('voice-bubble')).toBe(true);
  });

  it('leaves by itself, and never comes back', async () => {
    const { result, advance } = await open({ isArabicPhone: true, hasReadAPage: true });
    await advance(bubbleDelayMs);
    expect(result.current.layer).toBe('bubble');
    await advance(bubbleVisibleMs);
    expect(result.current.layer).toBeNull();
    await advance(bubbleDelayMs * 5);
    expect(result.current.layer).toBeNull();
  });

  it('stays for a screen reader until it is dismissed: it needs the time to reach it', async () => {
    const { result, advance } = await open({
      isArabicPhone: true,
      hasReadAPage: true,
      isScreenReaderOn: true,
    });
    await advance(bubbleDelayMs);
    expect(result.current.layer).toBe('bubble');
    await advance(bubbleVisibleMs * 10);
    expect(result.current.layer).toBe('bubble');
    await act(async () => result.current.retireBubble());
    expect(result.current.layer).toBeNull();
  });

  it('goes away when something else takes the reader (a voice, a panel, the bars hidden)', async () => {
    const { result, advance, rerender } = await open({ isArabicPhone: true, hasReadAPage: true });
    await advance(bubbleDelayMs);
    expect(result.current.layer).toBe('bubble');
    await rerender({ ...READY, isArabicPhone: true, hasReadAPage: true, isFree: false });
    expect(result.current.layer).toBeNull();
  });

  it('does not come while something else is on the reader', async () => {
    const { result, advance } = await open({
      isArabicPhone: true,
      hasReadAPage: true,
      isFree: false,
    });
    await advance(bubbleDelayMs * 5);
    expect(result.current.layer).toBeNull();
  });
});

describe('one at a time', () => {
  it('shows the sheet first and the bubble not at all in the same visit', async () => {
    const { result, advance, storage } = await open({ hasReadAPage: true });
    await advance(sheetDelayMs);
    expect(result.current.layer).toBe('sheet');
    await act(async () => result.current.closeSheet());
    await advance(bubbleDelayMs * 5);
    expect(result.current.layer).toBeNull();
    await settle();
    // The bubble was not shown, so it is not spent: the next visit shows it.
    expect(await createDiscoveryLog(storage).has('voice-bubble')).toBe(false);
  });

  it('shows nothing while the device has not said what was shown', async () => {
    const slow = {
      has: () => new Promise<boolean>(() => undefined),
      mark: () => Promise.resolve(),
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DiscoveryLogProvider log={slow}>{children}</DiscoveryLogProvider>
    );
    const { result } = await renderHook(
      () => useReaderDiscoveries({ ...READY, hasReadAPage: true }),
      {
        wrapper,
      },
    );
    await act(async () => jest.advanceTimersByTime(bubbleDelayMs * 10));
    expect(result.current.layer).toBeNull();
  });
});
