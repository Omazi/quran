import type { CommentaryEdition, IntroductionRule } from '@/domain/understanding';

/**
 * Who wrote an edition and where it comes from, as the sheet of a verse writes it under each
 * block (owner, D99: source and author on every block). Written in the edition's own language: an
 * edition is only shown in an interface of its language.
 */
export interface EditionCredit {
  /** The work, as its source names it; null where the source gives no title of its own. */
  readonly work: string | null;
  readonly author: string;
  /** Where the text was taken, as the source asks to be named (with its licence when it asks). */
  readonly source: string;
  /** The licence or the terms, in a few words (docs and notices; not shown on the sheet). */
  readonly licence: string;
  /** The page of the licence or of the terms. */
  readonly termsUrl: string;
}

export interface ChosenEdition extends CommentaryEdition {
  readonly credit: EditionCredit;
  /** An introduction the source stores inside the text of a verse, shown apart (folded). */
  readonly introduction?: IntroductionRule;
  /**
   * True when the source repeats one commentary at each verse it explains together: the sheet
   * then names the group (« Commenté avec les versets X à Y »).
   */
  readonly repeatsGroupedCommentary?: boolean;
  /**
   * True when the text holds a modern editor's notes between « ¬ » and « ¥ » (Tafsir Center): the
   * repository takes them out on reading, with their calls (D130), so that nothing else sees them.
   */
  readonly marksEditorNotes?: boolean;
}

/**
 * The editions the owner chose on 3 December 2026 (D99, « Données du 3 décembre »), in the order
 * the sheet prefers them. Only those whose files are in the app (`bundled-commentary.generated.ts`)
 * or downloadable (`downloaded-editions.ts`) are offered. Licences and conditions:
 * docs/DATA_SOURCES.md, section « Comprendre ».
 */
export const CHOSEN_EDITIONS: readonly ChosenEdition[] = [
  {
    // Rashid Maach (QuranEnc `french_rashid`), the owner's choice of 3 December 2026 in place of
    // Hamidullah. QuranEnc's conditions, accepted by the owner: republished without any change,
    // QuranEnc.com named, the version given, kept up to date with QuranEnc's latest version.
    id: 'rashid-fr',
    role: 'meaning',
    isShort: false,
    language: 'fr',
    credit: {
      work: null,
      author: 'Rachid Maach',
      source: 'QuranEnc.com',
      licence: 'republiée sans modification, selon les conditions de QuranEnc.com',
      termsUrl: 'https://quranenc.com/fr/browse/french_rashid',
    },
  },
  {
    // Taken from Project Gutenberg's eBook 16955, but its name is a trademark: a text stripped of
    // its header and licence does not carry it (licence report of 2 December 2026, 3.2).
    id: 'pickthall-en',
    role: 'meaning',
    isShort: false,
    language: 'en',
    credit: {
      work: 'The Meaning of the Glorious Koran (1930)',
      author: 'Marmaduke Pickthall',
      source: 'public domain',
      licence: 'public domain',
      termsUrl: 'https://www.gutenberg.org/ebooks/16955',
    },
  },
  {
    // The attribution the Tafsir Center itself gives this tafsir (tafsir-mcp, models.py).
    id: 'ibn-kathir-ar',
    role: 'tafsir',
    isShort: false,
    language: 'ar',
    credit: {
      work: 'تفسير ابن كثير',
      author: 'أبو الفداء إسماعيل بن كثير (ت. 774هـ)',
      source: 'مركز تفسير للدراسات القرآنية (tafsir.net)، بترخيص CC BY 4.0',
      licence: 'CC BY 4.0',
      termsUrl: 'https://github.com/tafsircenter/tafsir-mcp/blob/main/LICENSE-DATA',
    },
    // The base stores the whole opening of the book (« مقدمة مفيدة ») on 1:1, ended by a line of
    // three stars before the commentary of the basmala (file 001.json of data-ibn-kathir-ar-v1).
    introduction: {
      verse: { surah: 1, verse: 1 },
      startsWith: 'مقدمة مفيدة',
      separator: '\r\n***\r\n',
    },
    repeatsGroupedCommentary: true,
    marksEditorNotes: true,
  },
];
