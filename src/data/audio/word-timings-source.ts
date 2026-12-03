import { parseSurahTimings, type ReciterId, type SurahTimings } from '@/domain/audio';

import { TIMING_FILES } from './timing-files.generated';

/**
 * The word timings of a surah for a reciter, read from the app's files on first need
 * (assets/recitation-timings, rule 7); null when the reciter has none (the whole verse is then
 * followed). A malformed file throws: it is a defect of the build, not of the phone.
 */
export function loadSurahTimings(
  reciterId: ReciterId,
  surah: number,
  verseCount: number,
): SurahTimings | null {
  const loaders = TIMING_FILES[reciterId];
  if (loaders === undefined) return null;
  const load = loaders[surah - 1];
  if (load === undefined) throw new RangeError(`No timing file for surah ${surah}`);
  return parseSurahTimings(load(), { reciterId, surah, verseCount });
}
