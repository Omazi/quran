/**
 * Where the stage stands in its story of sixteen pages for a position of the pager of ten (award
 * review v3, approved by the owner on 28 November 2026; maquette `js/screens.js`, `trackOf`).
 * Between two pages the position walks in a straight line through every state of the story in
 * between, so one turn of the page grows the walls then opens the gates, or dries the garden for
 * three days then six; the stage, its captions, its sky and its voice are drawn at that place
 * exactly as they were for sixteen pages. Past either end (the rubber band), one page of the pager
 * is one page of the story. Pure, and a worklet: computed at every frame on the UI thread.
 */

import type { OnboardingPage } from './pages';

/** The place of each page of the flow in the story (`storyAt`), in order. */
export function storyStops(pages: readonly OnboardingPage[]): number[] {
  return pages.map((page) => page.storyAt);
}

export function storyPositionAt(position: number, stops: readonly number[]): number {
  'worklet';
  const last = stops.length - 1;
  if (last < 0) return position;
  const first = stops[0] ?? 0;
  const end = stops[last] ?? 0;
  if (position <= 0) return first + position;
  if (position >= last) return end + (position - last);
  const from = Math.floor(position);
  const along = position - from;
  const a = stops[from] ?? 0;
  const b = stops[from + 1] ?? a;
  return a + (b - a) * along;
}
