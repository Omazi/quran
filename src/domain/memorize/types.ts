/** Shared vocabulary of the memorization module ("le prof"). */

/** A number from 0 (included) to 1 (excluded), like `Math.random`. Injected for determinism. */
export type RandomSource = () => number;

/** A surah as the data writes it: its Uthmani verses, verse 1 first. */
export interface SurahText {
  readonly surah: number;
  readonly verses: readonly string[];
}
