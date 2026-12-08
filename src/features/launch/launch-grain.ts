/**
 * The grain of the illuminated page (D140): the paper's fibres and the specks of the matte gold.
 * The mockup draws them with SVG turbulence filters, which react-native-svg does not draw reliably;
 * here they are a small tile of short lines and dots, computed once from a fixed seed and repeated
 * by an SVG pattern. Nothing of it is computed again at each frame.
 */
import { launchPage } from '@/ui';

const G = launchPage.grain;

export interface Fibre {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly width: number;
  readonly opacity: number;
}

export interface Speck {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly opacity: number;
}

/** A small seeded random generator (mulberry32): the same grain on every launch and every phone. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (random: () => number, [low, high]: readonly [number, number]) =>
  low + (high - low) * random();

/** The paper's fibres: short lines lying almost along the page (the mockup's 0.02 × 0.9 noise). */
export function fibreTile(): Fibre[] {
  const random = seeded(G.seed);
  const tile = G.fibreTile;
  return Array.from({ length: G.fibreCount }, () => {
    const length = between(random, G.fibreLength);
    // Within six degrees of the horizontal.
    const angle = (random() - 0.5) * 0.2;
    const x1 = random() * tile;
    const y1 = random() * tile;
    return {
      x1,
      y1,
      x2: x1 + length * Math.cos(angle),
      y2: y1 + length * Math.sin(angle),
      width: between(random, G.fibreWidth),
      opacity: 0.35 + 0.65 * random(),
    };
  });
}

/** The specks of the matte gold (the mockup's `matte` filter): small dark dots. */
export function speckTile(): Speck[] {
  const random = seeded(G.seed + 1);
  const tile = G.speckTile;
  return Array.from({ length: G.speckCount }, () => ({
    x: random() * tile,
    y: random() * tile,
    size: between(random, G.speckSize),
    opacity: 0.4 + 0.6 * random(),
  }));
}
