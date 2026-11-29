/**
 * The arithmetic of the first launch's horizontal pages (owner, 27 November 2026; maquette-wow
 * MOTION-SPEC.md §4): what slides with the finger and how, the page indicator, the swipe hint.
 * Worklets: the pages call them on the UI thread at every frame.
 */

import { voiceStoryLayout as L } from '@/ui';

import { STORY_MOTION } from './config';

function clamp01(value: number): number {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

/**
 * A page's content as the pages pass: it slides by the whole width (the next page comes from the
 * right, from the left in right to left) and fades as `1 − 1.1 × distance`. With reduce motion it
 * only fades. The garden does not slide: it is the world (MOTION-SPEC.md §4, "Contenu").
 */
export function pageSlide(
  position: number,
  page: number,
  width: number,
  isRightToLeft: boolean,
  reducedMotion: boolean,
): { translateX: number; opacity: number } {
  'worklet';
  const distance = position - page;
  const opacity = clamp01(1 - STORY_MOTION.pageFadeRate * Math.abs(distance));
  if (reducedMotion) return { translateX: 0, opacity };
  const offset = -distance * width;
  // `+ 0`: never −0 (a page at rest is exactly in place).
  return { translateX: (isRightToLeft ? -offset : offset) + 0, opacity };
}

/**
 * How visible the words of a page are as the pages pass. They fade as `1 − 1.1 × distance` while
 * they slide. With "reduce motion" they do not slide (the pages stay in place): a page's words are
 * gone by the middle of the way and the next page's come over the second half, so two pages are
 * never read one over the other (apple-design skill › Reduced motion: cross-fade, not slide).
 */
export function pageFade(position: number, page: number, reducedMotion: boolean): number {
  'worklet';
  const rate = reducedMotion ? STORY_MOTION.reducedFadeRate : STORY_MOTION.pageFadeRate;
  return clamp01(1 - rate * Math.abs(position - page));
}

/**
 * The position a page's own demonstration (the mushaf, the rosette, the friends) sees: its page,
 * while the pages within one page of it slide, so that it moves with its page and not by itself.
 */
export function pinnedPosition(position: number, page: number): number {
  'worklet';
  return Math.abs(position - page) < 1 ? page : position;
}

/** A dot of the horizontal page indicator: 6 pt, the current page's 20 pt, changing with the finger. */
export function indicatorDotWidth(index: number, position: number): number {
  'worklet';
  const current = clamp01(1 - Math.abs(index - position));
  return L.indicatorDot + (L.indicatorDotCurrent - L.indicatorDot) * current;
}

/**
 * The swipe hint's arrow at `t` (0 to 1) of its loop: it goes 6 pt towards where the page goes
 * and comes back, ease-in-out (the mockup's `hintx`: 1.8 s). Towards the left, the right in right
 * to left.
 */
export function swipeHintNudge(t: number, isRightToLeft: boolean): number {
  'worklet';
  const along = clamp01(t);
  const swing = along < 0.5 ? along * 2 : (1 - along) * 2;
  const eased = swing < 0.5 ? 2 * swing * swing : 1 - Math.pow(-2 * swing + 2, 2) / 2;
  const nudge = -L.hintNudge * eased;
  return (isRightToLeft ? -nudge : nudge) + 0;
}
