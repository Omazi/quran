import type { VerseRef } from '../quran';

import { EVERYAYAH_BASE_URL, EVERYAYAH_SITE_URL } from './config';
import { recordingFileName } from './recording';

export type ReciterId =
  | 'maher-al-muaiqly'
  | 'abdurrahman-as-sudais'
  | 'saud-ash-shuraim'
  | 'mishary-alafasy'
  | 'mahmoud-khalil-al-husary'
  | 'muhammad-siddiq-al-minshawi'
  | 'abdul-basit-abdus-samad'
  | 'saad-al-ghamdi'
  | 'yasser-ad-dosari';

export interface Reciter {
  readonly id: ReciterId;
  readonly name: { readonly latin: string; readonly arabic: string };
  /** Only the Quran recited in Arabic (rule 1, owner's choice of 3 December 2026). */
  readonly language: 'ar';
  readonly riwaya: 'hafs';
  /**
   * The folder of the recitation on everyayah.com, or null while it is to confirm: such a
   * reciter is never offered (rule 2).
   */
  readonly everyAyahFolder: string | null;
  /** Where the word timings come from, or null: the whole verse is then followed. */
  readonly wordTimings: 'quran-align' | 'quranlab' | null;
}

/**
 * The nine reciters retained by the owner, in his order.
 *
 * The six folders known are the names of the EveryAyah recordings that quran-align timed (its
 * release of 24 November 2016, files checked by their SHA-1): the timings match those exact files,
 * so no other folder of the same reciter may be used. The three others (Maher Al-Muaiqly, Saad
 * Al-Ghamdi, Yasser Al-Dosari) are ready since 3 December 2026 (D102, « Données du 3 décembre »):
 * their folders are the ones QuranLab timed word by word (CC BY 4.0), named by its metadata.
 */
export const RETAINED_RECITERS: readonly Reciter[] = [
  reciter(
    'maher-al-muaiqly',
    'Maher Al-Muaiqly',
    'ماهر المعيقلي',
    'MaherAlMuaiqly128kbps',
    'quranlab',
  ),
  reciter(
    'abdurrahman-as-sudais',
    'Abdul Rahman Al-Sudais',
    'عبد الرحمن السديس',
    'Abdurrahmaan_As-Sudais_192kbps',
  ),
  reciter('saud-ash-shuraim', 'Saud Al-Shuraim', 'سعود الشريم', 'Saood_ash-Shuraym_128kbps'),
  reciter('mishary-alafasy', 'Mishary Rashid Alafasy', 'مشاري راشد العفاسي', 'Alafasy_128kbps'),
  reciter(
    'mahmoud-khalil-al-husary',
    'Mahmoud Khalil Al-Husary',
    'محمود خليل الحصري',
    'Husary_64kbps',
  ),
  reciter(
    'muhammad-siddiq-al-minshawi',
    'Mohamed Siddiq Al-Minshawi',
    'محمد صديق المنشاوي',
    'Minshawy_Murattal_128kbps',
  ),
  reciter(
    'abdul-basit-abdus-samad',
    'Abdul Basit Abdul Samad',
    'عبد الباسط عبد الصمد',
    'Abdul_Basit_Murattal_64kbps',
  ),
  reciter('saad-al-ghamdi', 'Saad Al-Ghamdi', 'سعد الغامدي', 'Ghamadi_40kbps', 'quranlab'),
  reciter(
    'yasser-ad-dosari',
    'Yasser Al-Dosari',
    'ياسر الدوسري',
    'Yasser_Ad-Dussary_128kbps',
    'quranlab',
  ),
];

function reciter(
  id: ReciterId,
  latin: string,
  arabic: string,
  folder: string | null,
  timings: Reciter['wordTimings'] = 'quran-align',
): Reciter {
  return {
    id,
    name: { latin, arabic },
    language: 'ar',
    riwaya: 'hafs',
    everyAyahFolder: folder,
    wordTimings: folder === null ? null : timings,
  };
}

export function reciterById(id: ReciterId): Reciter {
  const found = RETAINED_RECITERS.find((candidate) => candidate.id === id);
  if (found === undefined) throw new RangeError(`Unknown reciter: ${JSON.stringify(id)}`);
  return found;
}

export function isReciterReady(candidate: Reciter): boolean {
  return candidate.everyAyahFolder !== null;
}

/** The reciters that can be offered, in the owner's order. */
export function readyReciters(): readonly Reciter[] {
  return RETAINED_RECITERS.filter(isReciterReady);
}

/** The address of a recording on everyayah.com: the only place it is played from (rule 3). */
export function recordingUrl(candidate: Reciter, recording: VerseRef): string {
  if (candidate.everyAyahFolder === null) {
    throw new RangeError(`The EveryAyah folder of ${candidate.id} is still to confirm`);
  }
  return `${EVERYAYAH_BASE_URL}/${candidate.everyAyahFolder}/${recordingFileName(recording)}`;
}

export interface RecitationCredit {
  readonly audioSource: { readonly name: 'EveryAyah'; readonly url: string };
  readonly reciter: Reciter['name'];
  /** The CC BY 4.0 attribution of the word timings, or null without them. */
  readonly wordTimings: {
    readonly work: 'quran-align' | 'QuranLab';
    readonly author: 'Collin Fair' | 'QuranLab';
    readonly url: string;
    readonly licence: 'CC BY 4.0';
    readonly licenceUrl: string;
    readonly changes: string;
  } | null;
}

/** What must be shown wherever a reciter is heard (rule 13). */
export function recitationCredit(candidate: Reciter): RecitationCredit {
  return {
    audioSource: { name: 'EveryAyah', url: EVERYAYAH_SITE_URL },
    reciter: candidate.name,
    wordTimings:
      candidate.wordTimings === null
        ? null
        : candidate.wordTimings === 'quranlab'
          ? {
              work: 'QuranLab',
              author: 'QuranLab',
              url: 'https://huggingface.co/datasets/quranlab/quran-audio',
              licence: 'CC BY 4.0',
              licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
              changes:
                'Converted to one compact file per reciter and surah; runs out of order left out.',
            }
          : {
              work: 'quran-align',
              author: 'Collin Fair',
              url: 'https://github.com/cpfair/quran-align',
              licence: 'CC BY 4.0',
              licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
              changes:
                'Converted to one compact file per reciter and surah; runs out of order left out.',
            },
  };
}
