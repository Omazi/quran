import type { ReciterId } from '@/domain/audio';

/**
 * The files of « Écouter » that ship in the app (assets/recitations, NOTICE.txt there; D103,
 * finishings of 3 December 2026): the silence played while the person says the verse back, and
 * the seal of each voice as the lock screen's artwork. expo-audio and the lock screen take an
 * address, not a module: the address of the bundled file (`file://` in a build, the bundler's
 * address in development), as expo-audio's own `resolveSource` does.
 */
const SILENCE: number = require('../../../assets/recitations/silence.m4a');

const SEAL_ARTWORK: Readonly<Record<ReciterId, number>> = {
  'maher-al-muaiqly': require('../../../assets/recitations/seals/maher-al-muaiqly.png'),
  'abdurrahman-as-sudais': require('../../../assets/recitations/seals/abdurrahman-as-sudais.png'),
  'saud-ash-shuraim': require('../../../assets/recitations/seals/saud-ash-shuraim.png'),
  'mishary-alafasy': require('../../../assets/recitations/seals/mishary-alafasy.png'),
  'mahmoud-khalil-al-husary': require('../../../assets/recitations/seals/mahmoud-khalil-al-husary.png'),
  'muhammad-siddiq-al-minshawi': require('../../../assets/recitations/seals/muhammad-siddiq-al-minshawi.png'),
  'abdul-basit-abdus-samad': require('../../../assets/recitations/seals/abdul-basit-abdus-samad.png'),
  'saad-al-ghamdi': require('../../../assets/recitations/seals/saad-al-ghamdi.png'),
  'yasser-ad-dosari': require('../../../assets/recitations/seals/yasser-ad-dosari.png'),
};

interface AssetModule {
  Asset: {
    fromModule(module: number): {
      uri: string;
      localUri: string | null;
      downloadAsync(): Promise<unknown>;
    };
  };
}

function addressOf(module: number): string | null {
  try {
    // Loaded at first use: the tests that never listen never load the native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Asset } = require('expo-asset') as AssetModule;
    const asset = Asset.fromModule(module);
    if (asset.localUri === null) {
      // Copies a file served by the bundler (development) to the phone, for the next time.
      asset.downloadAsync().catch(() => undefined);
    }
    return asset.localUri ?? asset.uri;
  } catch {
    return null;
  }
}

/** The silent sound of the silence to say it back; '' when it cannot be found. */
export function recitationSilenceUri(): string {
  return addressOf(SILENCE) ?? '';
}

/** The seal of a voice for the lock screen, or null. */
export function sealArtworkUri(reciterId: ReciterId): string | null {
  return addressOf(SEAL_ARTWORK[reciterId]);
}
