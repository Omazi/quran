import type { KeyValueStorage } from './storage';

/** The key of the one document that says what the app has already shown. */
export const DISCOVERY_STORAGE_KEY = 'discoveries-seen';

/**
 * What the app says once, where it is of use (« le reste se découvre dans l'appli », D114;
 * offering-help.md › Creating tips: someone who has seen a tip is not told again):
 * - `voice-bubble`: the bubble on « Réciter » in the reader, after the first page counted;
 * - `reads-arabic-sheet`: the sheet « Tu lis l'arabe ? » at the first opening of the reader;
 * - `recognition-intro`: the question of « Reconnaître » at its first opening;
 * - `verse-number-bubble`: « Touche le numéro d'un verset pour le comprendre. » (D146), once a
 *   page has been read, with that number lit by the light of the recitation.
 * The other discoveries (Proches, Mémoriser, « Lire pour un défunt ») are not remembered: they
 * stand for as long as the person has no friend, no surah started, no khatma.
 */
export const DISCOVERIES = [
  'voice-bubble',
  'reads-arabic-sheet',
  'recognition-intro',
  'verse-number-bubble',
] as const;

export type Discovery = (typeof DISCOVERIES)[number];

export interface DiscoveryLog {
  /** Whether this was already shown. A storage that cannot be read says no: it shows once more. */
  has: (name: Discovery) => Promise<boolean>;
  /** Remembers that this was shown, on the device. Never throws for a storage that fails. */
  mark: (name: Discovery) => Promise<void>;
}

function isDiscovery(value: unknown): value is Discovery {
  return DISCOVERIES.some((name) => name === value);
}

/** The names kept in `text`; anything else (damaged text, an unknown name) is left out. */
function namesIn(text: string | null): ReadonlySet<Discovery> {
  if (text === null) return new Set();
  try {
    const parsed: unknown = JSON.parse(text);
    return new Set(Array.isArray(parsed) ? parsed.filter(isDiscovery) : []);
  } catch {
    return new Set();
  }
}

/**
 * The log of what was shown, over a storage of the device. It is one small document, a list of
 * names. The worst a failing storage can do is to show a hint once more, so it never raises: a
 * hint is a help, never a cause (the reader and the listening screen must not fail for it).
 * Writes go one after the other, each from what the one before wrote, so two names marked at the
 * same time are both kept.
 */
export function createDiscoveryLog(storage: KeyValueStorage): DiscoveryLog {
  let queue: Promise<unknown> = Promise.resolve();

  const read = async (): Promise<ReadonlySet<Discovery>> => {
    try {
      return namesIn(await storage.getItem(DISCOVERY_STORAGE_KEY));
    } catch {
      return new Set();
    }
  };

  return {
    has: async (name) => (await read()).has(name),
    mark: (name) => {
      if (!isDiscovery(name)) {
        return Promise.reject(new RangeError(`Not a discovery of the app: ${String(name)}.`));
      }
      const written = queue.then(async () => {
        const names = await read();
        if (names.has(name)) return;
        try {
          await storage.setItem(DISCOVERY_STORAGE_KEY, JSON.stringify([...names, name]));
        } catch {
          // Nothing is remembered: the hint may show once more.
        }
      });
      queue = written;
      return written;
    },
  };
}
