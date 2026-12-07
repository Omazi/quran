import { createPluralRules } from '@/i18n/plural-rules';

import { DAY_COUNT_DIGIT_WIDTHS, DAY_COUNT_REASONABLE_UNDER } from './config';

/** The width of a count's digits in the dock's face, in font units. */
function digitsWidth(count: number): number {
  return [...String(count)].reduce((sum, digit) => sum + (DAY_COUNT_DIGIT_WIDTHS[digit] ?? 0), 0);
}

/**
 * The counts of pages the day can reasonably write, the widest of each form (D128): one count per
 * plural form of the language under `DAY_COUNT_REASONABLE_UNDER` pages, with the most digits that
 * form takes, then the widest digits of the dock's face. In Arabic the words change with the count
 * (« صفحة واحدة », « صفحتان », « 10 صفحات », « 40 صفحة »), so each form is a candidate; the
 * dock measures them all with the day's goal and keeps its place for the day.
 */
export function widestDayCounts(language: string): number[] {
  const rule = createPluralRules(language);
  const widest = new Map<string, number>();
  for (let count = 0; count < DAY_COUNT_REASONABLE_UNDER; count += 1) {
    const form = rule.select(count);
    const best = widest.get(form);
    const isWider =
      best === undefined ||
      String(count).length > String(best).length ||
      (String(count).length === String(best).length && digitsWidth(count) > digitsWidth(best));
    if (isWider) widest.set(form, count);
  }
  return [...widest.values()].sort((a, b) => a - b);
}
