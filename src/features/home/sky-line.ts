import type { TFunction } from 'i18next';

import type { SunNotice } from '@/domain/sun';

import type { HomeLayout } from './home-model';

/**
 * What the line above "Ton jardin" says (award review v3, approved by the owner on 28 November
 * 2026): how long a thirsty garden has been without water, said without blame (review 3.8); near
 * sunrise and sunset, what the real sky is doing, the one place that tells the sky is the real one
 * (« Le soleil se couche dans 36 min »); otherwise the date. A young garden without a plant, which
 * waits for water, has no count of days: the sky of the hour and the date (D112).
 */
export type HomeLine =
  | { readonly kind: 'drought'; readonly days: number }
  | { readonly kind: 'sun'; readonly notice: SunNotice }
  | { readonly kind: 'date' };

export interface HomeLineFacts {
  readonly layout: HomeLayout;
  /** Days without reading, when the garden shows a drought; null otherwise. */
  readonly daysWithoutReading: number | null;
  /**
   * A thirsty layout on a garden that has no plant yet (`isYoungDrought`): its wait is not
   * counted in days above the title, and its sky is the hour's (D112).
   */
  readonly isYoungGarden?: boolean;
}

export function homeLineOf(facts: HomeLineFacts, notice: SunNotice | null): HomeLine {
  const isYoung = facts.isYoungGarden === true;
  if (facts.layout === 'thirsty' && !isYoung && facts.daysWithoutReading !== null) {
    return { kind: 'drought', days: facts.daysWithoutReading };
  }
  if ((facts.layout === 'growing' || isYoung) && notice !== null) return { kind: 'sun', notice };
  return { kind: 'date' };
}

/** The words of the line, or null for the date (the header formats it). */
export function homeLineText(line: HomeLine, t: TFunction<'home'>): string | null {
  switch (line.kind) {
    case 'drought':
      return t('progress.stillLabel', { count: line.days });
    case 'sun':
      switch (line.notice.kind) {
        case 'sunset-soon':
          return t('sky.sunsetSoon', { count: line.notice.minutes });
        case 'sunrise-soon':
          return t('sky.sunriseSoon', { count: line.notice.minutes });
        case 'sunset-now':
          return t('sky.sunsetNow');
        case 'sunrise-now':
          return t('sky.sunriseNow');
      }
      return null;
    case 'date':
      return null;
  }
}
