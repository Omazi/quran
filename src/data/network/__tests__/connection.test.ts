import { connectionOf, createConnectionWatch, type ExpoNetworkForConnection } from '../connection';

describe('the network of the phone, from expo-network', () => {
  it.each([
    [{ type: 'WIFI', isConnected: true, isInternetReachable: true }, 'wifi'],
    [{ type: 'ETHERNET', isConnected: true, isInternetReachable: true }, 'wifi'],
    [{ type: 'CELLULAR', isConnected: true, isInternetReachable: true }, 'cellular'],
    [{ type: 'NONE', isConnected: false, isInternetReachable: false }, 'none'],
    // Android: connected to a Wi-Fi without internet (a hotel's page, a dead box).
    [{ type: 'WIFI', isConnected: true, isInternetReachable: false }, 'none'],
    [{ type: 'UNKNOWN', isConnected: false }, 'none'],
    // The web, a VPN, Bluetooth: not known to be Wi-Fi, counted as mobile data (rule 10).
    [{ type: 'UNKNOWN', isConnected: true }, 'unknown'],
    [{ type: 'VPN', isConnected: true, isInternetReachable: true }, 'unknown'],
    [{}, 'unknown'],
  ] as const)('%j is %s', (state, expected) => {
    expect(connectionOf(state)).toBe(expected);
  });

  it('starts unknown, reads the network once, then follows its changes', async () => {
    let listener: ((state: { type?: string; isConnected?: boolean }) => void) | null = null;
    const network: ExpoNetworkForConnection = {
      getNetworkStateAsync: async () => ({ type: 'CELLULAR', isConnected: true }),
      addNetworkStateListener: (next) => {
        listener = next;
        return { remove: () => (listener = null) };
      },
    };
    const watch = createConnectionWatch(() => network);
    const seen: string[] = [];
    const stop = watch.subscribe(() => seen.push(watch.current()));
    expect(watch.current()).toBe('unknown');
    await Promise.resolve();
    await Promise.resolve();
    expect(seen).toEqual(['cellular']);
    listener!({ type: 'WIFI', isConnected: true });
    listener!({ type: 'WIFI', isConnected: true });
    expect(seen).toEqual(['cellular', 'wifi']);
    stop();
    listener!({ type: 'NONE', isConnected: false });
    expect(seen).toEqual(['cellular', 'wifi']);
    expect(watch.current()).toBe('none');
  });

  it('stays unknown when the module cannot be loaded', () => {
    const watch = createConnectionWatch(() => {
      throw new Error('no native module');
    });
    expect(watch.current()).toBe('unknown');
  });
});
