import { act, renderHook } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { CONTEMPLATE_MOTION } from '../config';
import { useContemplation } from '../contemplate-layer';

describe('pulling the contemplated garden down (rendu 4.17; gestures skill)', () => {
  async function contemplated() {
    await showLanguage('fr');
    const hook = await renderHook(() => useContemplation({ current: null }, false, true));
    await act(async () => hook.result.current.enter());
    expect(hook.result.current.isOn).toBe(true);
    return hook;
  }

  it('is a pull only while the garden is contemplated', async () => {
    await showLanguage('fr');
    const { result } = await renderHook(() => useContemplation({ current: null }, false, true));
    expect(result.current.pull.isActive()).toBe(false);
    await act(async () => result.current.enter());
    expect(result.current.pull.isActive()).toBe(true);
  });

  it('follows the finger 1:1', async () => {
    const { result } = await contemplated();
    await act(async () => result.current.pull.onMove(42));
    expect(result.current.pulled.get()).toBe(42);
  });

  it('leaves when let go past 120 points, or flung down', async () => {
    const far = await contemplated();
    await act(async () =>
      far.result.current.pull.onEnd(CONTEMPLATE_MOTION.pull.leaveAt + 1, 0, false),
    );
    expect(far.result.current.isOn).toBe(false);
    const flung = await contemplated();
    await act(async () =>
      flung.result.current.pull.onEnd(40, CONTEMPLATE_MOTION.pull.leaveSpeed + 1, false),
    );
    expect(flung.result.current.isOn).toBe(false);
  });

  it('comes back when let go short, or when the gesture is cancelled', async () => {
    const short = await contemplated();
    await act(async () => short.result.current.pull.onEnd(80, 100, false));
    expect(short.result.current.isOn).toBe(true);
    await act(async () => short.result.current.pull.onEnd(400, 2000, true));
    expect(short.result.current.isOn).toBe(true);
  });
});
