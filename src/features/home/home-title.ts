/**
 * What the top of the home garden says (award redesign, planche-02, owner's decision of
 * 30 November 2026, D90): the title says what grows, « Un oranger pousse », and the line under it
 * where the reading stands, « Hizb 25 : 3 pages sur 10 ». They take the words of the callout they
 * replace (design B, D82), which was pinned to the plant; the plant now has its ring of light.
 * Pure: the model and the translations in, the words out.
 *
 * - **A plant grows**: its phrase from the garden module, in capitals at the start
 *   (« Un oranger pousse », « شجرة برتقال تنمو »), then « Hizb 25 : 3 pages sur 10 ».
 * - **Day one**, before the first page: « Une terre nue », then « Ta première page fait couler
 *   l'eau. »; the streak says « Premier jour » instead of « 0 jours de suite » (planche-02).
 * - **A drought**: the state, never a reproach, « Ton jardin fane », then the exact effort,
 *   « Une page suffit pour que l'eau revienne »; no streak (planche-02, « Dix jours sans eau »).
 * - **Nothing grows** (the garden on display is complete): « Ton jardin », « 60 hizb sur 60 ».
 */

import type { TFunction } from 'i18next';

import type { HomeReadyModel } from './home-model';

export interface TitleTranslators {
  /** The `home` namespace, gendered where the screen is (`useGenderedTranslation`). */
  readonly home: TFunction<'home'>;
  readonly garden: TFunction<'garden'>;
  /** For the capital at the start of the sentence. */
  readonly language: string;
}

/** The pill beside the date: the days in a row, the first day, or nothing to say. */
export type HomeStreak =
  { readonly kind: 'days'; readonly days: number } | { readonly kind: 'firstDay' } | null;

export interface HomeTitle {
  readonly title: string;
  readonly subtitle: string;
  readonly streak: HomeStreak;
  /** The ring of light on the plant: only where a plant grows and the garden has water. */
  readonly showsRing: boolean;
  /** For tests and the screen check: which of the four. */
  readonly kind: 'growing' | 'firstDay' | 'thirsty' | 'complete';
}

/** The pages shown on the line: the model's, or those still shown until the drop lands. */
export interface ShownPages {
  readonly growingRead: number | null;
}

/** The first letter in capitals: the garden module writes its phrases to sit inside a sentence. */
function sentenceCase(text: string, language: string): string {
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}

/** Day one: nothing read yet, no hizb finished, no water ever (the gold plan of rendu 4.5). */
export function isFirstDay(model: HomeReadyModel): boolean {
  return (
    model.layout === 'growing' &&
    model.hizb.completed === 0 &&
    (model.growingPages?.read ?? 0) === 0 &&
    model.waterRun.kind === 'none'
  );
}

export function homeTitleOf(
  model: HomeReadyModel,
  { home, garden: gardenT, language }: TitleTranslators,
  shown?: ShownPages,
): HomeTitle {
  const { hizb, garden, layout } = model;
  if (layout === 'thirsty') {
    const phase = garden.phase === 'wilting' || garden.phase === 'dying' ? garden.phase : 'thirsty';
    return {
      title: home(`thirst.title.${phase}`),
      subtitle: home('today.onePage'),
      streak: null,
      showsRing: false,
      kind: 'thirsty',
    };
  }
  if (isFirstDay(model)) {
    return {
      title: home('firstDayTitle'),
      subtitle: home('growing.firstPage'),
      streak: { kind: 'firstDay' },
      showsRing: false,
      kind: 'firstDay',
    };
  }
  const streak: HomeStreak = model.streakDays > 0 ? { kind: 'days', days: model.streakDays } : null;
  const next = garden.nextElement;
  if (next === null || hizb.inProgress === null) {
    return {
      title: home('title'),
      subtitle: gardenT('readout.hizb.value', { hizb: hizb.completed, total: hizb.total }),
      streak,
      showsRing: false,
      kind: 'complete',
    };
  }
  const pages = model.growingPages;
  const read = shown?.growingRead ?? pages?.read ?? 0;
  return {
    title: sentenceCase(gardenT(`growing.${next.element.kind}`), language),
    subtitle:
      pages === null
        ? home('growing.lineAlone', { hizb: hizb.inProgress, total: hizb.total })
        : home('growing.hizbPages', {
            hizb: hizb.inProgress,
            pages: home('growing.pages', { count: read, total: pages.total }),
          }),
    streak,
    showsRing: true,
    kind: 'growing',
  };
}
