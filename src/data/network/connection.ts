import type { Connection } from '@/domain/audio';

/** What expo-network 58 says of the network (`NetworkState`). */
export interface NetworkStateForConnection {
  readonly type?: string;
  readonly isConnected?: boolean;
  readonly isInternetReachable?: boolean;
}

/** The part of expo-network 58 that is used (what a test replaces). */
export interface ExpoNetworkForConnection {
  getNetworkStateAsync(): Promise<NetworkStateForConnection>;
  addNetworkStateListener(listener: (state: NetworkStateForConnection) => void): {
    remove(): void;
  };
}

/** The types of network that cost nothing by the megabyte: Wi-Fi, and a cable. */
const UNMETERED = new Set(['WIFI', 'ETHERNET']);

/**
 * The network as « Écouter » needs it (rule 10 of docs/specs/recitations.md): Wi-Fi, mobile data,
 * none, or unknown. Connected without internet (Android checks it; iOS says the same as
 * `isConnected`) is none. A VPN, Bluetooth or the web hide what is under them: unknown, which
 * « Wi-Fi seulement » treats as mobile data.
 */
export function connectionOf(state: NetworkStateForConnection): Connection {
  if (state.isConnected === false || state.type === 'NONE') return 'none';
  if (state.isInternetReachable === false) return 'none';
  if (state.type !== undefined && UNMETERED.has(state.type)) return 'wifi';
  if (state.type === 'CELLULAR') return 'cellular';
  return 'unknown';
}

export interface ConnectionWatch {
  current(): Connection;
  /** Calls `listener` when the network changes; returns the function that stops it. */
  subscribe(listener: () => void): () => void;
}

/**
 * Follows the network of the phone with expo-network (MIT, Expo's module; owner's decision of
 * 3 December 2026, D103). Unknown until the first reading; a phone without the module (an old
 * build) stays unknown, as before: a failure then says the phone is offline.
 */
export function createConnectionWatch(
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadNetwork: () => ExpoNetworkForConnection = () => require('expo-network'),
): ConnectionWatch {
  let connection: Connection = 'unknown';
  const listeners = new Set<() => void>();
  const set = (next: Connection) => {
    if (next === connection) return;
    connection = next;
    for (const listener of [...listeners]) listener();
  };
  try {
    const network = loadNetwork();
    network.addNetworkStateListener((state) => set(connectionOf(state)));
    network
      .getNetworkStateAsync()
      .then((state) => set(connectionOf(state)))
      .catch(() => {
        // Not readable now: the next change will tell.
      });
  } catch {
    // No module: unknown.
  }
  return {
    current: () => connection,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
