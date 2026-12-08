/**
 * The profile's words for what grew (D134, `questions.md` of the validated mockup): the sentence
 * of the new things of a period, each name a part of its own that the finger can touch, and the
 * line said under the finger on the canal. The words come from the locale files; this file only
 * chooses and joins them.
 */

import type { TFunction } from 'i18next';

import type { GardenArrival, PeriodGrowth } from '@/domain/period-growth';
import type { LocalDate } from '@/domain/shared/local-date';

/** A piece of the sentence: plain words, its lead (the count, set apart) or a garden's element. */
export interface SentencePart {
  readonly text: string;
  /** The count that leads the sentence (« Six nouveautés »). */
  readonly isLead?: true;
  /** The element this name stands for: the word lights it in the garden. */
  readonly elementId?: string;
  readonly arrival?: GardenArrival;
}

export interface ProfileWords {
  /** The `profile` namespace. */
  readonly profile: TFunction;
  /** The `garden` namespace (« l’oranger t’attend »). */
  readonly garden: TFunction;
}

/** Up to this many names, the sentence names them all (« Six nouveautés : … »). */
export const NAMED_NEW_THINGS = 6;
/** Beyond it, the count and the most recent ones (« 14 nouveautés, dont … »). */
const NAMED_BEYOND = 2;

function nameOf(arrival: GardenArrival, t: TFunction): string {
  return t(`newThings.names.${arrival.element.kind}`);
}

/** The names, joined as the language joins a list: « a, b et c », « a, b, and c », « a، وb، وc ». */
export function joinedNames(arrivals: readonly GardenArrival[], t: TFunction): SentencePart[] {
  // Each joint is written with its name (« , {{name}} », « ، و{{name}} »): its words before the
  // name are the joint, so that the name alone is the word to touch.
  const joint = (key: string) => {
    const template = t(`newThings.join.${key}`, { name: '{{name}}' });
    return template.slice(0, template.indexOf('{{name}}'));
  };
  return arrivals.flatMap((arrival, index): SentencePart[] => {
    const name: SentencePart = {
      text: nameOf(arrival, t),
      elementId: arrival.element.id,
      arrival,
    };
    if (index === 0) return [name];
    const isLast = index === arrivals.length - 1;
    const key = isLast ? (arrivals.length === 2 ? 'pair' : 'last') : 'middle';
    return [{ text: joint(key) }, name];
  });
}

/** Puts parts in the place of `{{list}}` in a sentence. */
function around(sentence: string, list: readonly SentencePart[]): SentencePart[] {
  const at = sentence.indexOf('{{list}}');
  const before = sentence.slice(0, at);
  const after = sentence.slice(at + '{{list}}'.length);
  return [
    ...(before === '' ? [] : [{ text: before }]),
    ...list,
    ...(after === '' ? [] : [{ text: after }]),
  ];
}

/**
 * The sentence of what the period grew: « Six nouveautés : un olivier, … et des sources. »; beyond
 * six, « 14 nouveautés, dont un cyprès et des sources » (the two most recent); none, « Rien de neuf
 * encore : l’oranger t’attend, encore 7 pages. ». Null when nothing grew and nothing waits.
 */
export function newThingsSentence(
  growth: PeriodGrowth,
  words: ProfileWords,
): SentencePart[] | null {
  const { profile: t, garden } = words;
  const { arrivals, next } = growth;
  if (arrivals.length === 0) {
    if (next === null) return null;
    return [
      {
        text: t('newThings.none', {
          count: next.pagesLeft,
          waiting: garden(`waiting.${next.element.kind}`),
        }),
      },
    ];
  }
  if (arrivals.length > NAMED_NEW_THINGS) {
    const sentence = t('newThings.many', { count: arrivals.length, list: '{{list}}' });
    return around(sentence, joinedNames(arrivals.slice(-NAMED_BEYOND), t));
  }
  const lead = t(`newThings.lead.${arrivals.length}`);
  // The sentence's own words around the lead and the list (« {{lead}} : {{list}}. »).
  const sentence = t('newThings.sentence', { lead: '{{lead}}', list: '{{list}}' });
  const afterLead = sentence.slice(sentence.indexOf('{{lead}}') + '{{lead}}'.length);
  return [{ text: lead, isLead: true }, ...around(afterLead, joinedNames(arrivals, t))];
}

function partsOf(date: LocalDate, language: string): Record<string, string> {
  const formatter = new Intl.DateTimeFormat(`${language}-u-nu-latn`, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  return Object.fromEntries(
    formatter
      .formatToParts(new Date(`${date}T00:00:00Z`))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );
}

/** « Mardi 1er décembre », « Tuesday, December 1 », « الثلاثاء 1 ديسمبر ». */
export function scrubDate(date: LocalDate, language: string, t: TFunction): string {
  const { weekday = '', day = '', month = '' } = partsOf(date, language);
  const dayText = day === '1' ? t('scrub.firstOfMonth', { day }) : day;
  const text = t('scrub.date', { weekday, day: dayText, month });
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}

/** What a day of the canal holds, for the line under the finger. */
export interface DayHeld {
  readonly date: LocalDate;
  /** The words of a slab that is not a day (« Novembre 2026 »); the date's words otherwise. */
  readonly label?: string;
  readonly pages: number;
  readonly arrivals: readonly GardenArrival[];
}

/** Texts joined as the language joins a list (the joints of `joinedNames`). */
export function joinedTexts(texts: readonly string[], t: TFunction): string {
  const joint = (key: string) => {
    const template = t(`newThings.join.${key}`, { name: '{{name}}' });
    return template.slice(0, template.indexOf('{{name}}'));
  };
  return texts
    .map((text, index) => {
      if (index === 0) return text;
      const isLast = index === texts.length - 1;
      return `${joint(isLast ? (texts.length === 2 ? 'pair' : 'last') : 'middle')}${text}`;
    })
    .join('');
}

/** The names of what arrived, joined, as plain words. */
export function arrivedNames(arrivals: readonly GardenArrival[], t: TFunction): string {
  return joinedNames(arrivals, t)
    .map((part) => part.text)
    .join('');
}

/** « Mardi 1er décembre · 10 pages · la fontaine »; a day without a page: « … · Pas de lecture ». */
export function dayLine(
  { date, label, pages, arrivals }: DayHeld,
  language: string,
  { profile: t }: ProfileWords,
): string {
  const pieces = [label ?? scrubDate(date, language, t)];
  if (pages === 0) {
    pieces.push(t('scrub.noReading'));
  } else {
    pieces.push(t('scrub.pages', { count: pages }));
    if (arrivals.length > 0) pieces.push(arrivedNames(arrivals, t));
  }
  return pieces.join(' · ');
}
