/**
 * What the callout of the home garden says (design B, approved by the owner on 29 November 2026):
 * the words of the card it replaces, unchanged (garden-panel of v3), and what it is pinned to.
 * Pure: the model and the translations in, the words out.
 *
 * - A plant grows: « Un palmier-dattier pousse », « 3 pages sur 10 du hizb 25 », pinned to the
 *   plant; a tap shows the place in the garden (the card's chevron).
 * - A thirsty garden: the same places, other words, never a reproach: « Le palmier-dattier
 *   t'attend » (ux-writing › empathy; review 3.8).
 * - Nothing grows (the garden on display is complete): « 60 hizb sur 60 », pinned to the fountain,
 *   at the garden's centre, and not a button: there is no plant to show.
 */

import type { TFunction } from 'i18next';

import type { HomeReadyModel } from './home-model';

export interface CalloutTranslators {
  /** The `home` namespace, gendered where the screen is (`useGenderedTranslation`). */
  readonly home: TFunction<'home'>;
  readonly garden: TFunction<'garden'>;
  /** For the capital at the start of the sentence. */
  readonly language: string;
}

export interface CalloutContent {
  readonly title: string;
  /** The second line, or null when the title says it all. */
  readonly detail: string | null;
  /**
   * A third line that ties reading to the garden, on the first hizb only, when the garden is new
   * (« Chaque page lue fait grandir ton jardin »); null otherwise.
   */
  readonly note: string | null;
  /** The whole text, for VoiceOver, even when the lines are cut at large text sizes. */
  readonly accessibilityLabel: string;
  /** What the callout is pinned to: the growing plant, or the fountain at the centre. */
  readonly anchor: 'growth' | 'centre';
  /** A tap shows the plant (the card's chevron); false: plain text. */
  readonly opensGrowth: boolean;
  readonly testID: string;
  /**
   * Changes when the growing item changes (another plant, or none): the gentle entrance plays
   * then, not when a page is read.
   */
  readonly itemKey: string;
}

/** The first letter in capitals: the garden module writes its phrases to sit inside a sentence. */
function sentenceCase(text: string, language: string): string {
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}

export function calloutContentOf(
  model: HomeReadyModel,
  { home, garden: gardenT, language }: CalloutTranslators,
): CalloutContent {
  const { hizb, garden } = model;
  const next = garden.nextElement;
  if (next === null || hizb.inProgress === null) {
    const count = gardenT('readout.hizb.value', { hizb: hizb.completed, total: hizb.total });
    return {
      title: count,
      detail: null,
      note: null,
      accessibilityLabel: count,
      anchor: 'centre',
      opensGrowth: false,
      testID: 'home-hizb-count',
      itemKey: 'none',
    };
  }
  const isThirsty = model.layout === 'thirsty';
  const title = sentenceCase(
    gardenT(`${isThirsty ? 'waiting' : 'growing'}.${next.element.kind}`),
    language,
  );
  const pages = model.growingPages;
  const detail =
    pages === null
      ? home('growing.lineAlone', { hizb: hizb.inProgress, total: hizb.total })
      : // Named as the brief asks: « Hizb 1 : 2 pages sur 11 », apart from « Aujourd’hui ».
        home('growing.hizbPages', {
          hizb: hizb.inProgress,
          pages: home('growing.pages', { count: pages.read, total: pages.total }),
        });
  // The reading's effect, said once while the garden is new: what a page does here. On the bare
  // earth, before the first page, what that first page will do (rendu 4.5).
  const isBare = hizb.completed === 0 && pages !== null && pages.read === 0;
  const note =
    hizb.completed === 0 && !isThirsty
      ? home(isBare ? 'growing.firstPage' : 'growing.effect')
      : null;
  return {
    title,
    detail,
    note,
    accessibilityLabel: note === null ? `${title}, ${detail}` : `${title}, ${detail}. ${note}`,
    anchor: 'growth',
    opensGrowth: true,
    testID: isThirsty ? `home-notice-${garden.phase}` : 'home-growing',
    itemKey: `${next.element.id}:${next.element.kind}`,
  };
}
