import { useEffect, useRef, useState } from 'react';

/**
 * The layers of the garden kept mounted while the pages are flicked (D69).
 *
 * The iOS check's crash hunt killed the app with a native crash on the 25th of 30 flicks, 0.45 s
 * apart, just after 19 pictures were mounted at once (CI run 46278043773). Each flick sends the
 * scene elsewhere before it arrives (story-clock.ts): until then the garden mounted every layer of
 * the new walk in one commit (up to 12 native image views in one frame) and let them all go when
 * the scene arrived (up to 19 in one frame), then mounted the same pictures again one flick later.
 * Whatever native piece breaks under that (expo-image's views and their loads, the animated styles
 * of the layers torn down mid-frame), the garden no longer does it:
 *
 * - a layer is mounted a few pictures per frame, the nearest to the scene first (a walk takes at
 *   least 0.8 s: the scene never reaches a layer still waiting);
 * - a layer the scene no longer needs stays mounted (out of sight: a layer far from the scene is
 *   hidden, story-math.ts `gardenLayerLook`) until the pages have rested `releaseAfterMs`, then
 *   goes a few pictures per frame, the farthest first;
 * - unless the kept layers would pass the memory budget of D66 (`keep` distinct pictures): then
 *   the farthest of those the scene does not need go first, still a few per frame.
 */
/**
 * How long the pages must rest (what the scene needs unchanged) before what it no longer needs is
 * let go: longer than the 0.45 s between two flicks plus the drag (D69).
 */
export const RELEASE_AFTER_MS = 1000;

export interface SteadyPlan<K extends string> {
  /** The picture files a layer shows (one native image view each). */
  readonly assetsOf: (key: K) => readonly number[];
  /** How far the scene is from where a layer shows, in pages of the story. */
  readonly distanceOf: (key: K) => number;
  /** The most image views mounted, and the most let go, in one frame. */
  readonly perFrame: number;
  /** The most distinct pictures kept mounted when the scene needs fewer. */
  readonly keep: number;
  /** How long the wanted layers must stay the same before the others are let go. */
  readonly releaseAfterMs: number;
}

function distinctPictures<K extends string>(keys: readonly K[], plan: SteadyPlan<K>): number {
  return new Set(keys.flatMap((key) => plan.assetsOf(key))).size;
}

/**
 * One frame of the plan: the layers mounted next, from those mounted now, those the scene needs
 * (`wanted`) and how long they have been the same (`restedMs`). Pure: the hook below and the tests
 * call it.
 */
export function stepLayers<K extends string>(
  mounted: readonly K[],
  wanted: readonly K[],
  restedMs: number,
  plan: SteadyPlan<K>,
): readonly K[] {
  const isWanted = new Set(wanted);
  const views = (key: K) => plan.assetsOf(key).length;
  const missing = wanted
    .filter((key) => !mounted.includes(key))
    .sort((a, b) => plan.distanceOf(a) - plan.distanceOf(b));
  const nearest = missing[0];

  // What goes: layers the scene does not need, the farthest first, within the views a frame may
  // let go: to make room within the budget for the next one it needs, or all once the pages rest.
  const extras = mounted
    .filter((key) => !isWanted.has(key))
    .sort((a, b) => plan.distanceOf(b) - plan.distanceOf(a));
  const isRested = restedMs >= plan.releaseAfterMs;
  let next = [...mounted];
  let releasing = 0;
  for (const key of extras) {
    const withNearest = nearest === undefined ? next : [...next, nearest];
    if (!isRested && distinctPictures(withNearest, plan) <= plan.keep) break;
    if (releasing > 0 && releasing + views(key) > plan.perFrame) break;
    next = next.filter((other) => other !== key);
    releasing += views(key);
  }

  // What comes in: the nearest of the missing layers, within the views a frame may mount and the
  // budget (unless nothing but what the scene needs is left: what it needs is always mounted).
  let mounting = 0;
  for (const key of missing) {
    if (mounting > 0 && mounting + views(key) > plan.perFrame) break;
    const hasExtras = next.some((other) => !isWanted.has(other));
    if (hasExtras && distinctPictures([...next, key], plan) > plan.keep) break;
    next.push(key);
    mounting += views(key);
  }
  return next;
}

/**
 * The layers left once those the scene does not need are let go, the farthest first, until the
 * distinct pictures are within the budget again: all at once, for memory (a smaller budget, when
 * the friends' gardens or the garden of the goal come near their pages).
 */
export function withinBudget<K extends string>(
  mounted: readonly K[],
  wanted: readonly K[],
  plan: SteadyPlan<K>,
): readonly K[] {
  const extras = mounted
    .filter((key) => !wanted.includes(key))
    .sort((a, b) => plan.distanceOf(b) - plan.distanceOf(a));
  let next = [...mounted];
  for (const key of extras) {
    if (distinctPictures(next, plan) <= plan.keep) break;
    next = next.filter((other) => other !== key);
  }
  return next;
}

function sameLayers<K extends string>(a: readonly K[], b: readonly K[]): boolean {
  return a.length === b.length && a.every((key) => b.includes(key));
}

/**
 * The layers to mount now (see `stepLayers`), stepped once a frame until they match what the scene
 * needs. The first render mounts what the scene needs at once (the page opened, or photographed by
 * the screen check, is complete in its first frame). Called during render: the plan must not read
 * shared values (Reanimated warns), its distances come from React state.
 */
export function useSteadyLayers<K extends string>(
  wanted: readonly K[],
  plan: SteadyPlan<K>,
): readonly K[] {
  const [mounted, setMounted] = useState<readonly K[]>(wanted);
  const [wake, setWake] = useState(0);
  const wantedKey = [...wanted].sort().join(' ');
  const latest = useRef({ wanted, plan, mounted });
  // When what the scene needs last changed (0: nothing kept yet, nothing to wait for).
  const since = useRef({ key: wantedKey, at: 0 });
  useEffect(() => {
    latest.current = { wanted, plan, mounted };
  });
  useEffect(() => {
    if (since.current.key !== wantedKey) since.current = { key: wantedKey, at: Date.now() };
    const rested = () => Date.now() - since.current.at;
    const { wanted: now, plan: rules } = latest.current;
    const base = withinBudget(mounted, now, rules);
    const next = stepLayers(base, now, rested(), rules);
    if (!sameLayers(next, mounted)) {
      const frame = requestAnimationFrame(() => {
        const fresh = latest.current;
        const kept = withinBudget(fresh.mounted, fresh.wanted, fresh.plan);
        const stepped = stepLayers(kept, fresh.wanted, rested(), fresh.plan);
        if (!sameLayers(stepped, fresh.mounted)) setMounted(stepped);
      });
      return () => cancelAnimationFrame(frame);
    }
    if (!mounted.some((key) => !now.includes(key))) return undefined;
    // Kept for now: look again once the pages have rested long enough.
    const timer = setTimeout(
      () => setWake((count) => count + 1),
      Math.max(0, rules.releaseAfterMs - rested()) + 1,
    );
    return () => clearTimeout(timer);
    // `wake` looks again once the rest is long enough; a new plan (a smaller budget) at once.
  }, [mounted, wantedKey, wake, plan]);
  // Over the budget (it shrank as the friends' gardens or the goal's came near): what the scene
  // does not need is gone from this very render, so that what takes its place never adds to it.
  return withinBudget(mounted, wanted, plan);
}

/**
 * True as soon as `isOn` is, and still true until it has been false for `ms` (D69): a piece of
 * the stage mounted near its page is not torn down and mounted again at each flick that passes it.
 * Never kept past its page when `mayLinger` is false (the memory budget needs its share).
 */
export function useLingering(isOn: boolean, ms: number, mayLinger = true): boolean {
  const [isKept, setKept] = useState(isOn);
  // On again: kept from now on (adjusting state as the prop changes).
  if (isOn && !isKept) setKept(true);
  useEffect(() => {
    if (isOn) return undefined;
    const timer = setTimeout(() => setKept(false), ms);
    return () => clearTimeout(timer);
  }, [isOn, ms]);
  return isOn || (isKept && mayLinger);
}
