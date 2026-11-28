/**
 * The heartbeat of the listening rosette, as pure functions of time (worklets: the rosette calls
 * them on the UI thread at every frame; tests call them as plain functions). The values are the
 * validated mockup's (`ROSETTE_HEARTBEAT`, maquette-wow MOTION-SPEC.md §1–2); the curves are the
 * mockup's own (`js/rosette.js`: a cubic ease-out to the peak, a quadratic ease-in-out back).
 */
import { ROSETTE_HEARTBEAT } from '../config';

export const HEARTBEAT = ROSETTE_HEARTBEAT;

function easeOut(t: number): number {
  'worklet';
  return 1 - Math.pow(1 - t, 3);
}

function easeInOut(t: number): number {
  'worklet';
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** How far into the beat at `ms` (0 at rest, a beat's amplitude at its peak). */
export function beatEnvelope(ms: number): number {
  'worklet';
  const { cycleMs, beats, attackMs, decayMs } = HEARTBEAT;
  const x = ((ms % cycleMs) + cycleMs) % cycleMs;
  let envelope = 0;
  for (const beat of beats) {
    const d = x - beat.atMs;
    if (d >= 0 && d < attackMs) {
      envelope = Math.max(envelope, beat.amplitude * easeOut(d / attackMs));
    } else if (d >= attackMs && d < attackMs + decayMs) {
      envelope = Math.max(envelope, beat.amplitude * (1 - easeInOut((d - attackMs) / decayMs)));
    }
  }
  return envelope;
}

export interface Beat {
  /** 0 for the first, strong beat; 1 for the second, lighter one. */
  readonly index: number;
  readonly amplitude: number;
}

/** The beats that start after `from` and up to `to` (ms): one ripple and one haptic each. */
export function beatsBetween(from: number, to: number): Beat[] {
  'worklet';
  const found: Beat[] = [];
  if (to <= from) return found;
  const { cycleMs, beats } = HEARTBEAT;
  const first = Math.floor(from / cycleMs);
  const last = Math.floor(to / cycleMs);
  for (let cycle = first; cycle <= last; cycle += 1) {
    for (let index = 0; index < beats.length; index += 1) {
      const beat = beats[index];
      if (beat === undefined) continue;
      const at = cycle * cycleMs + beat.atMs;
      if (at > from && at <= to) found.push({ index, amplitude: beat.amplitude });
    }
  }
  return found;
}

/** How far the found bloom is, `since` ms after it started (−1: no bloom): 0 → 1 → 0 in 900 ms. */
export function bloomAmount(since: number): number {
  'worklet';
  const { bloomUpMs, bloomMs } = HEARTBEAT;
  if (since <= 0 || since >= bloomMs) return 0;
  if (since < bloomUpMs) return easeOut(since / bloomUpMs);
  return 1 - easeInOut((since - bloomUpMs) / (bloomMs - bloomUpMs));
}

export interface HeartbeatLook {
  /** The whole rosette's scale. */
  readonly scale: number;
  /** The opacity of the light on the lines (night), and of the gold lines inside. */
  readonly glow: number;
  readonly inside: number;
}

/**
 * The rosette at `ms` of its heartbeat, `bloomSince` ms after the found bloom started (−1 while it
 * still listens: the beat stops at the bloom). With reduce motion, no punch: only the light beats.
 */
export function heartbeatLook(
  ms: number,
  bloomSince: number,
  reducedMotion: boolean,
): HeartbeatLook {
  'worklet';
  const h = HEARTBEAT;
  const beat = bloomSince >= 0 ? 0 : beatEnvelope(ms);
  const bloom = bloomAmount(bloomSince);
  return {
    scale: reducedMotion ? 1 : 1 + h.punch * beat + h.bloomScale * bloom,
    glow: h.glowRest + h.glowByBeat * beat + h.bloomGlow * bloom,
    inside: h.insideRest + h.insideByBeat * beat + h.bloomInside * bloom,
  };
}

export interface RippleLook {
  readonly scale: number;
  readonly opacity: number;
  /** Line width in points. */
  readonly width: number;
}

function ripple(age: number, amplitude: number, duration: number): RippleLook | null {
  'worklet';
  if (!(age >= 0 && age < duration)) return null;
  const k = age / duration;
  const q = easeOut(k);
  const h = HEARTBEAT;
  return {
    scale: 1 + (h.rippleScale - 1) * q,
    opacity: h.rippleOpacity * amplitude * (1 - k),
    width: h.rippleWidthFrom + (h.rippleWidthTo - h.rippleWidthFrom) * q,
  };
}

/** A beat's ripple, `age` ms after its beat (null once gone). */
export function rippleLook(age: number, amplitude: number): RippleLook | null {
  'worklet';
  return ripple(age, amplitude, HEARTBEAT.rippleMs);
}

/** One of the three gold ripples of the found moment, `since` ms after the bloom started. */
export function goldRippleLook(index: number, since: number): RippleLook | null {
  'worklet';
  const gold = HEARTBEAT.goldRipples[index];
  if (gold === undefined || since < 0) return null;
  return ripple(since - gold.atMs, gold.amplitude, HEARTBEAT.goldRippleMs);
}

/**
 * The haptic of a beat (MOTION-SPEC.md §1): a light impact for the first beat, a softer one for
 * the second, on the same frame as the punch (Apple's "harmony" rule). Given to `playHaptic`.
 */
export function beatHaptic(beat: Beat): 'light' | 'soft' {
  return beat.index === 0 ? 'light' : 'soft';
}
