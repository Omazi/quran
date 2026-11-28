import {
  HEARTBEAT,
  beatEnvelope,
  beatsBetween,
  bloomAmount,
  goldRippleLook,
  heartbeatLook,
  rippleLook,
} from '../heartbeat';

describe('the heartbeat of listening (MOTION-SPEC.md §1)', () => {
  it('beats twice close together then rests, over an 1100 ms cycle', () => {
    expect(HEARTBEAT.cycleMs).toBe(1100);
    expect(HEARTBEAT.beats).toEqual([
      { atMs: 0, amplitude: 1 },
      { atMs: 240, amplitude: 0.62 },
    ]);
    // Rest at the start of a beat, the peak 90 ms later, back to rest 300 ms after the peak.
    expect(beatEnvelope(0)).toBe(0);
    expect(beatEnvelope(90)).toBeCloseTo(1);
    expect(beatEnvelope(240 + 90)).toBeCloseTo(0.62);
    expect(beatEnvelope(240 + 390)).toBeCloseTo(0);
    // The rest, from 630 to 1100: nothing moves.
    for (const ms of [640, 800, 1000, 1099]) expect(beatEnvelope(ms)).toBe(0);
    // It loops without a seam.
    expect(beatEnvelope(1100 + 90)).toBeCloseTo(beatEnvelope(90));
    expect(beatEnvelope(5 * 1100 + 330)).toBeCloseTo(beatEnvelope(330));
  });

  it('rises fast (ease-out) and falls slowly (ease-in-out)', () => {
    // A third of the way up is already more than a third of the peak.
    expect(beatEnvelope(30)).toBeGreaterThan(0.5);
    // A quarter of the way down is still near the peak.
    expect(beatEnvelope(90 + 75)).toBeGreaterThan(0.8);
  });

  it('names each beat that starts between two moments, for ripples and haptics', () => {
    expect(beatsBetween(-1, 0)).toEqual([{ index: 0, amplitude: 1 }]);
    expect(beatsBetween(0, 239)).toEqual([]);
    expect(beatsBetween(200, 260)).toEqual([{ index: 1, amplitude: 0.62 }]);
    expect(beatsBetween(1000, 1400)).toEqual([
      { index: 0, amplitude: 1 },
      { index: 1, amplitude: 0.62 },
    ]);
    expect(beatsBetween(500, 500)).toEqual([]);
  });

  it('punches the rosette by 6.5 % of the amplitude, and lights its lines', () => {
    expect(heartbeatLook(90, -1, false).scale).toBeCloseTo(1.065);
    expect(heartbeatLook(330, -1, false).scale).toBeCloseTo(1.0403, 3);
    expect(heartbeatLook(800, -1, false)).toEqual({ scale: 1, glow: 0.22, inside: 0.5 });
    const peak = heartbeatLook(90, -1, false);
    expect(peak.glow).toBeCloseTo(0.22 + 0.55);
    expect(peak.inside).toBeCloseTo(0.5 + 0.35);
  });

  it('with reduce motion, only the light of the lines beats', () => {
    const peak = heartbeatLook(90, -1, true);
    expect(peak.scale).toBe(1);
    expect(peak.glow).toBeCloseTo(0.77);
  });

  it('sends a ripple per beat: the star grows ×1 → ×1.6 in 950 ms and fades', () => {
    expect(rippleLook(0, 1)).toEqual({ scale: 1, opacity: 0.5, width: 1.6 });
    const end = rippleLook(949, 1);
    expect(end?.scale).toBeCloseTo(1.6, 1);
    expect(end?.opacity).toBeLessThan(0.01);
    expect(rippleLook(950, 1)).toBeNull();
    expect(rippleLook(-1, 1)).toBeNull();
    // The second, lighter beat sends a fainter ripple.
    expect(rippleLook(0, 0.62)?.opacity).toBeCloseTo(0.31);
  });

  it('blooms when the passage is found: ×1.14 in 225 ms, back to 1 at 900 ms', () => {
    expect(bloomAmount(-1)).toBe(0);
    expect(bloomAmount(0)).toBe(0);
    expect(bloomAmount(100)).toBeGreaterThan(0.5);
    expect(bloomAmount(225)).toBeCloseTo(1);
    expect(bloomAmount(900)).toBe(0);
    expect(heartbeatLook(0, 225, false).scale).toBeCloseTo(1.14);
    // The beat stops at the bloom: no punch while it blooms.
    expect(heartbeatLook(90, 225, false).scale).toBeCloseTo(1.14);
  });

  it('sends three gold ripples at 0, 120 and 240 ms, 1100 ms each', () => {
    expect(goldRippleLook(0, 0)?.scale).toBe(1);
    expect(goldRippleLook(1, 100)).toBeNull();
    expect(goldRippleLook(1, 120)?.scale).toBe(1);
    expect(goldRippleLook(2, 240 + 1100)).toBeNull();
  });
});
