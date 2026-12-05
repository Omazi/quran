/**
 * The hook every discovery asks: new, or already shown? Unknown while the device answers, so that
 * nothing flashes for someone who has seen it; « seen » where the app cannot remember at all (a
 * hint that cannot be remembered would be repeated for ever).
 */
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createMemoryStorage } from '@/data/storage/memory-storage';
import { createDiscoveryLog } from '@/store';

import { DiscoveryLogProvider, useDiscovery } from '../discovery-context';

function wrapperOf(log: ReturnType<typeof createDiscoveryLog> | null) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <DiscoveryLogProvider log={log}>{children}</DiscoveryLogProvider>;
  };
}

describe('useDiscovery', () => {
  it('is unknown while the device answers, then new', async () => {
    let answer: (isSeen: boolean) => void = () => undefined;
    const slow = {
      has: () => new Promise<boolean>((resolve) => (answer = resolve)),
      mark: () => Promise.resolve(),
    };
    const { result } = await renderHook(() => useDiscovery('voice-bubble'), {
      wrapper: wrapperOf(slow),
    });
    expect(result.current.status).toBe('unknown');
    await act(async () => answer(false));
    expect(result.current.status).toBe('new');
  });

  it('is seen for what was shown before the restart, and never new again', async () => {
    const storage = createMemoryStorage();
    await createDiscoveryLog(storage).mark('recognition-intro');
    const { result } = await renderHook(() => useDiscovery('recognition-intro'), {
      wrapper: wrapperOf(createDiscoveryLog(storage)),
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe('seen');
  });

  it('marking it seen is remembered on the device and answered at once', async () => {
    const storage = createMemoryStorage();
    const { result } = await renderHook(() => useDiscovery('reads-arabic-sheet'), {
      wrapper: wrapperOf(createDiscoveryLog(storage)),
    });
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      result.current.markSeen();
    });
    expect(result.current.status).toBe('seen');
    expect(await createDiscoveryLog(storage).has('reads-arabic-sheet')).toBe(true);
  });

  it('is seen where there is nothing to remember with (no storage): never a hint that repeats', async () => {
    const { result } = await renderHook(() => useDiscovery('voice-bubble'), {
      wrapper: wrapperOf(null),
    });
    expect(result.current.status).toBe('seen');
  });

  it('without a provider, it uses the device and, where there is none (tests), is seen', async () => {
    const { result } = await renderHook(() => useDiscovery('voice-bubble'));
    expect(result.current.status).toBe('seen');
  });
});
