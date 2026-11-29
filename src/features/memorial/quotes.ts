import { splitVerseWords, WORD_SEPARATOR } from '@/domain/quran';
import type { AppLanguage } from '@/i18n/resources';

/**
 * A meaning of a verse in the interface's language. None is shown until the owner (and a scholar
 * for religious wording) has validated it: `validated: false` keeps it out of every screen
 * (owner's rule, 28 November 2026: no invented translation is shipped). The drafts below are
 * listed in the owner's file of texts to validate (« Lire pour un défunt »).
 */
export interface QuoteMeaning {
  readonly text: string;
  readonly validated: boolean;
  /** Where the wording comes from; "draft" for a proposal written for the owner to review. */
  readonly source: string;
}

/**
 * A verse quoted on a screen of « Lire pour un défunt »: its place, and, for an extract, the
 * whole words kept (0-based word indices of the Uthmani text, checked against the data in the
 * tests). The Arabic itself is never written here: it is read from the app's Quran data.
 */
export interface QuranQuote {
  readonly id: string;
  readonly surah: number;
  readonly verse: number;
  /** First word kept, for an extract that starts inside the verse; absent: the whole verse. */
  readonly fromWord?: number;
  /** A line above the verse ("Pour un père ou une mère"), a key of the memorial namespace. */
  readonly headingKey?: string;
  readonly meanings: Readonly<Partial<Record<AppLanguage, QuoteMeaning>>>;
}

const DRAFT = 'draft, written for review; not taken from a published translation';

/** « إِنَّا لِلَّهِ وَإِنَّآ إِلَيۡهِ رَٰجِعُونَ » (Al-Baqara, 156, after « قالوا »): the presentation. */
export const INNA_LILLAH: QuranQuote = {
  id: 'innaLillah',
  surah: 2,
  verse: 156,
  fromWord: 5,
  meanings: {
    fr: {
      text: 'Nous sommes à Allah, et c’est vers Lui que nous retournerons.',
      validated: false,
      source: DRAFT,
    },
    en: {
      text: 'We belong to Allah, and to Him we shall return.',
      validated: false,
      source: DRAFT,
    },
  },
};

/** « رَبَّنَا تَقَبَّلۡ مِنَّآۖ إِنَّكَ أَنتَ ٱلسَّمِيعُ ٱلۡعَلِيمُ » (Al-Baqara, 127): the completion. */
export const TAQABBAL: QuranQuote = {
  id: 'taqabbal',
  surah: 2,
  verse: 127,
  fromWord: 7,
  meanings: {
    fr: {
      text: 'Notre Seigneur, accepte cela de notre part : c’est Toi l’Audient, l’Omniscient.',
      validated: false,
      source: DRAFT,
    },
    en: {
      text: 'Our Lord, accept this from us: You are the All-Hearing, the All-Knowing.',
      validated: false,
      source: DRAFT,
    },
  },
};

/** The duas of the Quran on the Douas screen, in the mockup's order. */
export const QURAN_DUAS: readonly QuranQuote[] = [
  {
    id: 'hashr10',
    surah: 59,
    verse: 10,
    meanings: {
      fr: {
        text: 'Ceux qui sont venus après eux disent : « Notre Seigneur, pardonne-nous, ainsi qu’à nos frères qui nous ont précédés dans la foi, et ne mets dans nos cœurs aucune rancune envers ceux qui ont cru. Notre Seigneur, Tu es Compatissant et Très Miséricordieux. »',
        validated: false,
        source: DRAFT,
      },
      en: {
        text: 'Those who came after them say: “Our Lord, forgive us and our brothers who preceded us in faith, and put no rancour in our hearts towards those who believe. Our Lord, You are Kind and Most Merciful.”',
        validated: false,
        source: DRAFT,
      },
    },
  },
  {
    id: 'ibrahim41',
    surah: 14,
    verse: 41,
    meanings: {
      fr: {
        text: 'Notre Seigneur, pardonne-moi, ainsi qu’à mes parents et aux croyants, le jour où se dressera le compte.',
        validated: false,
        source: DRAFT,
      },
      en: {
        text: 'Our Lord, forgive me, my parents and the believers on the Day the reckoning is established.',
        validated: false,
        source: DRAFT,
      },
    },
  },
  {
    id: 'isra24',
    surah: 17,
    verse: 24,
    fromWord: 7,
    headingKey: 'duas.forParent',
    meanings: {
      fr: {
        text: 'Mon Seigneur, fais-leur miséricorde comme ils m’ont élevé tout petit.',
        validated: false,
        source: DRAFT,
      },
      en: {
        text: 'My Lord, have mercy on them as they raised me when I was small.',
        validated: false,
        source: DRAFT,
      },
    },
  },
  {
    id: 'nuh28',
    surah: 71,
    verse: 28,
    meanings: {
      fr: {
        text: 'Mon Seigneur, pardonne-moi, ainsi qu’à mes parents, à quiconque entre dans ma maison en croyant, et aux croyants et aux croyantes ; et n’ajoute aux injustes que la perte.',
        validated: false,
        source: DRAFT,
      },
      en: {
        text: 'My Lord, forgive me, my parents, whoever enters my house as a believer, and the believing men and women; and increase the wrongdoers in nothing but ruin.',
        validated: false,
        source: DRAFT,
      },
    },
  },
];

/** The meaning a screen may show: only a validated one, and never in Arabic (the verse is). */
export function shownMeaning(quote: QuranQuote, language: AppLanguage): string | null {
  if (language === 'ar') return null;
  const meaning = quote.meanings[language];
  return meaning !== undefined && meaning.validated ? meaning.text : null;
}

/** The words of the quote, cut from the verse as the data gives it, joined by the data's space. */
export function quoteText(quote: QuranQuote, verseText: string): string {
  const words = splitVerseWords(verseText);
  if (quote.fromWord !== undefined && (quote.fromWord < 0 || quote.fromWord >= words.length)) {
    throw new RangeError(
      `Quote ${quote.id}: no word ${quote.fromWord} in ${quote.surah}:${quote.verse}`,
    );
  }
  return words.slice(quote.fromWord ?? 0).join(WORD_SEPARATOR);
}
