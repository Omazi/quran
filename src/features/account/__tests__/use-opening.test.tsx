/**
 * What counts as an opening of the app, for the invitation to create an account (D118): a new
 * launch, or a return to the foreground after the app was in the background. Whether a page had
 * been counted is read at that instant, and only then.
 */
import { act, renderHook } from '@testing-library/react-native';
import type { AppStateStatus } from 'react-native';

import { useOpening, type AppStateSource } from '../use-opening';

/** An app state the test drives by hand. */
function fakeAppState(initial: AppStateStatus = 'active') {
  const handlers = new Set<(state: AppStateStatus) => void>();
  const source: AppStateSource & { currentState: AppStateStatus } = {
    currentState: initial,
    addEventListener: (_type, handler) => {
      handlers.add(handler);
      return { remove: () => void handlers.delete(handler) };
    },
  };
  const go = async (state: AppStateStatus) => {
    source.currentState = state;
    await act(async () => {
      handlers.forEach((handler) => handler(state));
    });
  };
  return { source, go, handlers };
}

describe('the opening the invitation reads', () => {
  it('a new launch with nothing read has no garden to keep', async () => {
    const app = fakeAppState();
    const { result } = await renderHook(() => useOpening(false, app.source));
    expect(result.current).toEqual({ hasGarden: false, isForeground: true });
  });

  it('a first answer of the system that is not yet known counts as in front', async () => {
    const app = fakeAppState('unknown');
    const { result } = await renderHook(() => useOpening(true, app.source));
    expect(result.current).toEqual({ hasGarden: true, isForeground: true });
  });

  it('a new launch with a page counted before has one', async () => {
    const app = fakeAppState();
    const { result } = await renderHook(() => useOpening(true, app.source));
    expect(result.current).toEqual({ hasGarden: true, isForeground: true });
  });

  it('a page counted during the opening does not make this opening one with a garden', async () => {
    const app = fakeAppState();
    const view = await renderHook(({ read }: { read: boolean }) => useOpening(read, app.source), {
      initialProps: { read: false },
    });
    await view.rerender({ read: true });
    expect(view.result.current.hasGarden).toBe(false);
  });

  it('the next return to the foreground after that page is one', async () => {
    const app = fakeAppState();
    const view = await renderHook(({ read }: { read: boolean }) => useOpening(read, app.source), {
      initialProps: { read: false },
    });
    await view.rerender({ read: true });
    await app.go('background');
    expect(view.result.current.isForeground).toBe(false);
    await app.go('active');
    expect(view.result.current).toEqual({ hasGarden: true, isForeground: true });
  });

  it('a pass through the inactive state (an alert, the control centre) is not an opening', async () => {
    const app = fakeAppState();
    const view = await renderHook(({ read }: { read: boolean }) => useOpening(read, app.source), {
      initialProps: { read: false },
    });
    await view.rerender({ read: true });
    await app.go('inactive');
    expect(view.result.current.isForeground).toBe(false);
    await app.go('active');
    expect(view.result.current).toEqual({ hasGarden: false, isForeground: true });
  });

  it('an app that comes back with still nothing read has no garden to keep', async () => {
    const app = fakeAppState();
    const view = await renderHook(() => useOpening(false, app.source));
    await app.go('background');
    await app.go('active');
    expect(view.result.current.hasGarden).toBe(false);
  });

  it('an app launched in the background starts its opening when it comes forward', async () => {
    const app = fakeAppState('background');
    const view = await renderHook(({ read }: { read: boolean }) => useOpening(read, app.source), {
      initialProps: { read: false },
    });
    expect(view.result.current.isForeground).toBe(false);
    await view.rerender({ read: true });
    await app.go('active');
    expect(view.result.current).toEqual({ hasGarden: true, isForeground: true });
  });

  it('stops listening when it goes', async () => {
    const app = fakeAppState();
    const view = await renderHook(() => useOpening(true, app.source));
    expect(app.handlers.size).toBe(1);
    await view.unmount();
    expect(app.handlers.size).toBe(0);
  });
});
