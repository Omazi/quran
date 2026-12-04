import { I18nManager } from 'react-native';

export type WritingDirection = 'ltr' | 'rtl';

/**
 * The writing direction of the interface. React Native fixes it at launch (`I18nManager`), and
 * mirrors rows, logical margins and `start`/`end` text alignment by itself; this function is for
 * the few places that must be told, such as the SwiftUI hosts.
 */
export function getWritingDirection(): WritingDirection {
  return I18nManager.isRTL ? 'rtl' : 'ltr';
}

/** Left-to-right isolate and pop directional isolate (Unicode Bidi Algorithm, UAX #9). */
const LRI = '⁦';
const PDI = '⁩';

/**
 * A run of figures that must read left to right inside a right-to-left line ("3/5", not "/53"):
 * the digits are weak characters, so in Arabic the bidi algorithm reorders them around the slash.
 * The isolate keeps the run together and keeps the line around it from reordering it. The app
 * writes Latin digits in Arabic too, so the run stays as it is, only isolated.
 */
export function isolateLtr(run: string): string {
  return `${LRI}${run}${PDI}`;
}

/** First-strong isolate: the run takes the direction of its own first strong letter. */
const FSI = '⁨';

/**
 * A person's name inside a sentence of another script ("Mostapha" in an Arabic line). The isolate
 * lays the name out on its own, so it keeps its own letters in order, and it does not count when
 * the line decides its direction: a Latin first letter would otherwise turn the whole Arabic
 * sentence left to right and drop the name at its end. Not for VoiceOver labels.
 */
export function isolateName(name: string): string {
  return `${FSI}${name}${PDI}`;
}

/** "3/5" as one isolated run. */
export function fractionText(part: number, whole: number): string {
  return isolateLtr(`${part}/${whole}`);
}

/**
 * For a row made of several texts (the first figure animates apart from the goal): the row does
 * not mirror and each text reads left to right, so the figures sit as "3" then "/5" in every
 * language (right-to-left.md › Numbers: numerals and fractions keep their order).
 */
export const ltrFiguresRow = { direction: 'ltr' } as const;
export const ltrFigure = { writingDirection: 'ltr' } as const;
