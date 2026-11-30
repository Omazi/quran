import { useCallback, useEffect, useRef, useState } from 'react';

import type { GlideDropListener } from '@/features/garden';
import { dropTimings, type DropTimings, type Point } from '@/features/reader/drop-moment';
import { spacing } from '@/ui';

import { playFeedback } from './feedback-events';

/** A drop on its way to the tree: a new `id` starts a new fall (`DropOverlay`). */
export interface HomeDrop {
  readonly id: number;
  readonly from: Point;
  readonly to: Point;
  readonly timings: DropTimings;
}

/**
 * Where the drop that comes home starts: under the status bar, above the garden (the maquette's
 * `y: 104` on its 852-point phone, 45 under its status bar), and how far above the plant's
 * middle it lands (`growthTop() - 2`: on the young tree, not in its roots).
 */
export const DROP_HOME = { fromBelowTop: spacing.xxl, landAbovePlant: spacing.md } as const;

/**
 * The drop of the page read comes home (award review v3, approved by the owner on 28 November
 * 2026): back from the reader, once the camera has reached the plant, the reader's drop, larger,
 * forms under the status bar and falls on the tree; the tree grows when it lands and the water of
 * "Lire et arroser" moves (`sloshKey`). Image, sound and touch on the same frame at the impact
 * (apple-design › Multimodal feedback; playing-haptics.md › complement other feedback): the sound
 * of the drop as it falls, then the growth's own sound and light haptic. The glide never runs with
 * Reduce Motion, so neither does the drop: the tree simply has its new size.
 */
export function useDropHome(
  topInset: number,
  /** The drop landed on the plant: the line of the day moves on, the word shows (D90). */
  onLanded?: () => void,
): {
  drop: HomeDrop | null;
  sloshKey: number;
  beforeGrow: GlideDropListener;
  /** The glide ended or was stopped: a drop still falling goes, and lands nowhere. */
  cancel: () => void;
} {
  const [drop, setDrop] = useState<HomeDrop | null>(null);
  const [sloshKey, setSloshKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);
  const landed = useRef(onLanded);
  useEffect(() => {
    landed.current = onLanded;
  }, [onLanded]);

  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setDrop(null);
  }, []);

  const beforeGrow = useCallback<GlideDropListener>(
    (plant, proceed) => {
      if (timer.current !== null) clearTimeout(timer.current);
      const from = { x: plant.x, y: topInset + DROP_HOME.fromBelowTop };
      const to = { x: plant.x, y: Math.max(from.y, plant.y - DROP_HOME.landAbovePlant) };
      const timings = dropTimings(from.y, to.y);
      const id = nextId.current;
      nextId.current += 1;
      setDrop({ id, from, to, timings });
      playFeedback('drop');
      timer.current = setTimeout(() => {
        timer.current = null;
        setSloshKey((key) => key + 1);
        proceed();
        landed.current?.();
      }, timings.totalMs);
    },
    [topInset],
  );

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  return { drop, sloshKey, beforeGrow, cancel };
}
