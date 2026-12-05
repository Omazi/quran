import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { createDiscoveryLog, type Discovery, type DiscoveryLog } from '@/store';

/**
 * `undefined`: nothing was given, the device's own log is used. `null`: given, and there is
 * nothing to remember with. Tests give a log over a memory storage.
 */
const DiscoveryLogContext = createContext<DiscoveryLog | null | undefined>(undefined);

export function DiscoveryLogProvider({
  log,
  children,
}: {
  log: DiscoveryLog | null;
  children: ReactNode;
}) {
  return <DiscoveryLogContext.Provider value={log}>{children}</DiscoveryLogContext.Provider>;
}

let deviceLog: DiscoveryLog | null | undefined;

/**
 * The log over the device's storage, loaded when first needed. Where the storage cannot load (the
 * unit tests have no native module) there is none: nothing is shown that could not be remembered.
 */
function deviceDiscoveryLog(): DiscoveryLog | null {
  if (deviceLog === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { deviceStorage } = require('@/data/storage') as typeof import('@/data/storage');
      deviceLog = createDiscoveryLog(deviceStorage);
    } catch {
      deviceLog = null;
    }
  }
  return deviceLog;
}

/** What the device says of a discovery: unknown while it answers, then new or already seen. */
export type DiscoveryStatus = 'unknown' | 'new' | 'seen';

export interface DiscoveryState {
  readonly status: DiscoveryStatus;
  /** It was shown: remembered on the device, and `seen` from now on. */
  readonly markSeen: () => void;
}

/**
 * Whether a discovery is still to be shown (D114). It is `seen` for someone who has seen it and
 * where nothing can be remembered, so it never flashes and never repeats; `unknown` only while the
 * device answers, which a caller treats like « not yet ».
 */
export function useDiscovery(name: Discovery): DiscoveryState {
  const given = useContext(DiscoveryLogContext);
  const [log] = useState(() => (given === undefined ? deviceDiscoveryLog() : given));
  const [status, setStatus] = useState<DiscoveryStatus>(log === null ? 'seen' : 'unknown');
  useEffect(() => {
    if (log === null) return undefined;
    let isCurrent = true;
    log.has(name).then(
      (isSeen) => {
        if (isCurrent) setStatus((was) => (was === 'seen' || isSeen ? 'seen' : 'new'));
      },
      () => {
        // A log that cannot answer is treated as one that was not asked: a hint is never a cause.
        if (isCurrent) setStatus('seen');
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [log, name]);
  const markSeen = useCallback(() => {
    setStatus('seen');
    log?.mark(name).catch(() => undefined);
  }, [log, name]);
  return { status, markSeen };
}
