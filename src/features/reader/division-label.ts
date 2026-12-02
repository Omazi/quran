/**
 * The markers of the margin of the mushaf, in words (D93, D95). The owner's rule (2 December
 * 2026): « comme dans le Coran ». The Madani mushaf in Hafs prints الجزء، الحزب، ربع الحزب، نصف
 * الحزب، ثلاثة أرباع الحزب in its margin, and nothing finer: no eighth. Each label is one of those
 * five, never a composition « Juz · Hizb · ¼ ». In French and English the fraction is the sign
 * « ¼ », « ½ », « ¾ »: the part of the hizb already passed, as the margin means it.
 *
 * Pure: the translator is given. Reusable wherever a position is named (the reader, the Quran tab,
 * and the friends' cards once their position is shared).
 */

import {
  HIZB_COUNT,
  PAGE_COUNT,
  QUARTERS_PER_HIZB,
  type DivisionMark,
  type DivisionStart,
  type QuranStructure,
} from '@/domain/quran';

/** A translator of the `reader` namespace (react-i18next's `t`, or `getTranslator`). */
export type ReaderTranslate = (key: string, options: Record<string, unknown>) => string;

/** `written`: as printed (« ¼ du hizb 25 »). `spoken`: as VoiceOver says it (« Un quart… »). */
export type DivisionLabelForm = 'written' | 'spoken';

/** What a label needs from a marker: which one, and the juz and hizb it belongs to. */
export type DivisionMarker = Pick<DivisionStart, 'mark' | 'juz' | 'hizb'>;

/** The label of a margin marker: « ربع الحزب 25 », « ¼ du hizb 25 », « Juz 14 ». */
export function divisionLabel(
  translate: ReaderTranslate,
  marker: DivisionMarker,
  form: DivisionLabelForm = 'written',
): string {
  const key = form === 'spoken' ? `divisions.spoken.${marker.mark}` : `divisions.${marker.mark}`;
  return translate(key, { juz: marker.juz, hizb: marker.hizb });
}

const MARGIN_GLYPHS: Readonly<Record<DivisionMark, string | null>> = {
  juz: null,
  hizb: null,
  quarter: '¼',
  half: '½',
  threeQuarters: '¾',
};

/**
 * The sign set beside a notch in the reader's narrow margin: the fraction of the hizb passed. A
 * hizb or juz start has none (its notch is the larger one, its words are in the label).
 */
export function divisionMarginGlyph(mark: DivisionMark): string | null {
  return MARGIN_GLYPHS[mark];
}

/**
 * The last margin marker passed where the reading resumes, at the top of `page`: the marker in
 * force at its first verse (a marker that opens the page is passed as soon as it is read).
 */
export function resumeMarker(structure: QuranStructure, page: number): DivisionStart {
  return structure.lastMarkerAtVerse(structure.firstVerseOfPage(page));
}

/** First and last page covered by one quarter of hizb (1..240). */
function quarterPages(structure: QuranStructure, quarter: number): [number, number] {
  const first = structure.pageOfVerse(structure.quarterStart(quarter).verse);
  if (quarter === HIZB_COUNT * QUARTERS_PER_HIZB) {
    return [first, PAGE_COUNT];
  }
  const next = structure.quarterStart(quarter + 1).verse;
  const nextPage = structure.pageOfVerse(next);
  const opensItsPage =
    structure.firstVerseOfPage(nextPage).surah === next.surah &&
    structure.firstVerseOfPage(nextPage).verse === next.verse;
  return [first, Math.max(first, opensItsPage ? nextPage - 1 : nextPage)];
}

/**
 * The quarters of `hizb` the khatma holds, counted from its start (0..4): a quarter counts once
 * every page it covers is read, and a later quarter only after the ones before it, so the
 * number reads like the margin (« ¼ »: the first quarter is passed). A page shared by two
 * quarters counts for both, as a page shared by two hizb does in the khatma.
 */
export function hizbQuartersRead(
  structure: QuranStructure,
  readPages: ReadonlySet<number>,
  hizb: number,
): number {
  if (!Number.isInteger(hizb) || hizb < 1 || hizb > HIZB_COUNT) {
    throw new RangeError(`Invalid hizb: ${hizb}`);
  }
  let read = 0;
  for (let offset = 0; offset < QUARTERS_PER_HIZB; offset += 1) {
    const [first, last] = quarterPages(structure, (hizb - 1) * QUARTERS_PER_HIZB + offset + 1);
    for (let page = first; page <= last; page += 1) {
      if (!readPages.has(page)) return read;
    }
    read += 1;
  }
  return read;
}
