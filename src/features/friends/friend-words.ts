import type { TFunction } from 'i18next';

import type { WaterStatus } from './friend-garden';
import { shortWaterOf } from './friends-list-model';
import type { FriendCard } from './friends-model';

/** When a friend last watered, in words: always said, never left to the colour of a symbol. */
export function waterWords(water: WaterStatus, t: TFunction<'friends'>): string {
  switch (water.kind) {
    case 'today':
      return t('card.wateredToday');
    case 'days-ago':
      return water.days === 1
        ? t('card.wateredYesterday')
        : t('card.notWatered', { count: water.days });
    case 'never':
      return t('card.neverWatered');
  }
}

/**
 * The water as the mockups say it: "arrosé depuis 21 jours" while the streak runs (watered today
 * or yesterday, two days in a row or more), otherwise when they last watered.
 */
function waterSince(card: FriendCard, water: WaterStatus, t: TFunction<'friends'>): string {
  const streakRuns = water.kind === 'today' || (water.kind === 'days-ago' && water.days === 1);
  if (streakRuns && card.streakDays !== null && card.streakDays >= 2) {
    return t('card.wateredSince', { count: card.streakDays });
  }
  return waterWords(water, t);
}

/** The line of a garden card: "38 hizb, arrosé depuis 21 jours" (docs/design/accueil.png). */
export function cardDetails(card: FriendCard, t: TFunction<'friends'>): string {
  if (card.hizbCompleted === null || card.water === null) return t('card.hidden');
  return t('card.details', {
    hizb: t('card.hizb', { count: card.hizbCompleted }),
    water: waterSince(card, card.water, t),
  });
}

/**
 * The line under a friend's name on their page: "Hizb 38 sur 60, arrosé depuis 21 jours", the
 * hizb said as on their card in the list (board `08-jardin-proche`, D109; ux-writing: one thing,
 * one wording; was "38 hizb sur 60", docs/design/visite.png).
 */
export function visitSummary(card: FriendCard, t: TFunction<'friends'>): string {
  if (card.hizbCompleted === null || card.water === null) return t('card.hidden');
  return t('card.details', {
    hizb: t('row.hizbLine', { hizb: card.hizbCompleted }),
    water: waterSince(card, card.water, t),
  });
}

/** What a screen reader says of a card: the name, then the same words as the screen. */
export function cardLabel(card: FriendCard, t: TFunction<'friends'>): string {
  if (card.hizbCompleted === null) return t('card.hiddenLabel', { name: card.name });
  return t('card.label', { name: card.name, details: cardDetails(card, t) });
}

/**
 * The line of a friend's garden in the Proches tab, v3 (award review, approved on 28 November
 * 2026): where the garden is and when it last had water, as one sentence, without a middle dot
 * and without a streak to compare (« Hizb 38 sur 60, arrosé aujourd’hui »; Gentler Streak: one
 * compares with oneself only).
 */
export function rowDetails(card: FriendCard, t: TFunction<'friends'>): string {
  if (card.hizbCompleted === null || card.water === null) return t('card.hidden');
  const water = card.water;
  let words: string;
  if (water.kind === 'today') words = t('row.today');
  else if (water.kind === 'never') words = t('row.never');
  else if (water.days === 1) words = t('row.yesterday');
  else words = t('row.dry', { count: water.days });
  return t('row.details', { hizb: card.hizbCompleted, water: words });
}

/**
 * The two lines of a friend's card of sky (audit A to Z, board `07-proches`, D109): where the
 * garden is, « Hizb 42 sur 60 », then its water, « Arrosé aujourd’hui » or « 6 jours sans eau »,
 * each a whole line (audit 40: « aujourd’hui » and « eau » were left alone at the end of a line;
 * typography.md › wrap rather than truncate). Null when the friend hides their garden. VoiceOver
 * keeps the one sentence of `rowLabel`.
 */
export function cardLines(
  card: FriendCard,
  t: TFunction<'friends'>,
): { readonly hizb: string; readonly water: string } | null {
  if (card.hizbCompleted === null || card.water === null) return null;
  const water = card.water;
  let words: string;
  if (water.kind === 'today') words = t('row.todayLine');
  else if (water.kind === 'never') words = t('row.neverLine');
  else if (water.days === 1) words = t('row.yesterdayLine');
  else words = t('row.dry', { count: water.days });
  return { hizb: t('row.hizbLine', { hizb: card.hizbCompleted }), water: words };
}

/** What a screen reader says of a friend's garden row: the name, then the same words. */
export function rowLabel(card: FriendCard, t: TFunction<'friends'>): string {
  if (card.hizbCompleted === null) return t('card.hiddenLabel', { name: card.name });
  return t('card.label', { name: card.name, details: rowDetails(card, t) });
}

/**
 * The line of a friend's compact row, from seven friends (recommandation.md, section 7; D94):
 * « Hizb 42 · arrosé aujourd’hui », and the short form of a garden without water, « Hizb 41 ·
 * 9 jours sans eau ».
 */
export function compactDetails(card: FriendCard, t: TFunction<'friends'>): string {
  const water = shortWaterOf(card);
  if (card.hizbCompleted === null || water === null) return t('card.hidden');
  const words =
    water.kind === 'today'
      ? t('row.today')
      : water.kind === 'yesterday'
        ? t('row.yesterday')
        : water.kind === 'never'
          ? t('row.never')
          : t('row.dryShort', { count: water.days });
  return t('row.compact', { hizb: card.hizbCompleted, water: words });
}
