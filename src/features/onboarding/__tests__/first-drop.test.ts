/**
 * The first drop (docs/DECISIONS.md, D61): the moment of the first page as a function of its
 * clock. The night of the launch, the basmala written in gold ink, a drop that falls slowly, the
 * ring of light, the mirage of the complete garden, then the dawn on the bare earth.
 */
import { quranRepository } from '@/data/quran';
import { basmalaInkMetrics, inkMetrics, quranDisplayText } from '@/ui';

import { BASMALA_INK } from '../basmala-ink';
import {
  FIRST_DROP,
  advanceFirstDrop,
  dawnAt,
  dropLook,
  earthAt,
  firstDropPlan,
  inkPlan,
  inkWholeAt,
  mirageLook,
  nightAt,
  nightLayers,
  opensWithFirstDrop,
  penAt,
  planLook,
  ringLook,
  signLook,
  sproutLook,
  wordsArrival,
  type FirstDropPhase,
} from '../first-drop';
import { recitedLines } from '../recitation';

const INK = inkPlan(BASMALA_INK);
/** The drop falls 120 points on an iPhone 13 (stage-layout.ts, `firstDropLayout`). */
const FULL = firstDropPlan(INK, 120, false);
const REDUCED = firstDropPlan(INK, 120, true);
const LONG_AFTER = 60_000;

describe('the basmala drawn from the outlines of the Quran font', () => {
  it('is verse 1:1 of the mushaf as the data layer gives it, nothing typed or changed', async () => {
    // The words the line under the garden showed on this page until now (recitation.ts).
    const first = recitedLines(await quranRepository.getPage(1))[0]?.words.join(' ');
    expect(BASMALA_INK.text).toBe(first);
    // No sign of this verse is one the font needs another code point for (quran-display.ts).
    expect(quranDisplayText(BASMALA_INK.text)).toBe(BASMALA_INK.text);
    expect(BASMALA_INK.words).toHaveLength(BASMALA_INK.text.split(' ').length);
  });

  it('holds every outline inside its ink box, and the box inside the font’s measured ink', () => {
    const [left, top, right, bottom] = BASMALA_INK.ink;
    const boxes = [
      ...BASMALA_INK.words.map((word) => word.box),
      ...BASMALA_INK.dots.map((dot) => dot.box),
      ...BASMALA_INK.marks.map((mark) => mark.box),
      BASMALA_INK.ayah.box,
    ];
    for (const box of boxes) {
      expect(box[0]).toBeGreaterThanOrEqual(left);
      expect(box[1]).toBeGreaterThanOrEqual(top);
      expect(box[2]).toBeLessThanOrEqual(right);
      expect(box[3]).toBeLessThanOrEqual(bottom);
    }
    // The same measures as the text views of the app (ink-centre.ts): 0.755 em under the line.
    expect(bottom / BASMALA_INK.unitsPerEm).toBeLessThanOrEqual(basmalaInkMetrics.inkBottom);
    expect(-top / BASMALA_INK.unitsPerEm).toBeLessThanOrEqual(inkMetrics.quran.inkTop);
  });

  it('has the skeleton of four words, three dots, the vowel signs and the ornament', () => {
    expect(BASMALA_INK.words.every((word) => word.rasm.startsWith('M'))).toBe(true);
    expect(BASMALA_INK.dots.map((dot) => dot.word)).toEqual([0, 2, 3]);
    expect(BASMALA_INK.marks).toHaveLength(19);
    expect(BASMALA_INK.ayah.d.startsWith('M')).toBe(true);
  });
});

describe('the ink: the strokes, then the dots, then the vowels', () => {
  it('writes the words one after the other from right to left, the pen lifted between two', () => {
    expect(INK.strokes).toHaveLength(4);
    INK.strokes.forEach((stroke, index) => {
      const next = INK.strokes[index + 1];
      expect(stroke.to).toBeLessThan(stroke.from);
      if (next === undefined) return;
      expect(next.start - stroke.end).toBe(FIRST_DROP.penLiftMs);
      // The next word is further left.
      expect(next.from).toBeLessThan(stroke.to);
    });
    // 0.2 ms per unit of the font: the whole skeleton in about 1.4 s.
    expect(INK.rasmEnd - FIRST_DROP.inkStartMs).toBeGreaterThan(1200);
    expect(INK.rasmEnd - FIRST_DROP.inkStartMs).toBeLessThan(1600);
  });

  it('moves the pen only leftwards: what is written stays written', () => {
    let before = penAt(0, INK);
    expect(before).toBeGreaterThan(BASMALA_INK.ink[2]);
    for (let t = 0; t <= INK.end + 200; t += 8) {
      const pen = penAt(t, INK);
      expect(pen).toBeLessThanOrEqual(before);
      before = pen;
    }
    // At the end the pen is past the leftmost ink of the last word.
    expect(penAt(INK.rasmEnd, INK)).toBeLessThan(BASMALA_INK.words[3]?.rasmBox[0] ?? 0);
  });

  it('sets the dots of a word after its strokes, never before', () => {
    BASMALA_INK.dots.forEach((dot, index) => {
      const stroke = INK.strokes[dot.word];
      expect(INK.dots[index]).toBeGreaterThanOrEqual((stroke?.end ?? 0) + FIRST_DROP.dotAfterMs);
      expect(signLook(INK.dots[index] ?? 0, INK.dots[index] ?? 0, 'dot', 0).opacity).toBe(0);
    });
  });

  it('lets the vowels fall in a cascade from right to left once the letters are nearly written, then the ornament', () => {
    const first = INK.marks[0] ?? 0;
    expect(first).toBe(INK.rasmEnd - FIRST_DROP.marksLeadMs);
    INK.marks.forEach((start, index) => {
      expect(start).toBe(first + index * FIRST_DROP.markStaggerMs);
    });
    // In the order of the hand: from the right.
    const centres = BASMALA_INK.marks.map((mark) => (mark.box[0] + mark.box[2]) / 2);
    expect([...centres].sort((a, b) => b - a)).toEqual(centres);
    // The ornament starts as the last signs fall, 60 ms before one more sign would.
    expect(INK.ayah).toBe(
      first + INK.marks.length * FIRST_DROP.markStaggerMs - FIRST_DROP.ayahLeadMs,
    );
    expect(INK.end).toBe(Math.max(INK.ayah + FIRST_DROP.ayahMs, INK.rasmEnd + 200));
  });

  it('never shows a sign from nothing: it comes from a little smaller or a little higher, with its opacity', () => {
    const dot = signLook(10, 0, 'dot', 0);
    expect(dot.scale).toBeGreaterThanOrEqual(FIRST_DROP.dotScaleFrom);
    const mark = signLook(10, 0, 'mark', 0);
    expect(mark.rise).toBeGreaterThan(0);
    for (const kind of ['dot', 'mark', 'ayah'] as const) {
      const rest = signLook(LONG_AFTER, 0, kind, 0);
      expect(rest).toEqual({ opacity: 1, scale: 1, rise: 0, turn: 0 });
    }
  });
});

describe('the sequence: a drop, the impact, the mirage, the dawn', () => {
  it('forms the drop as the last word is written, holds it, then lets it fall under one gravity', () => {
    expect(FULL.dropAt).toBe(
      Math.max(
        INK.rasmEnd - FIRST_DROP.dropBeforeInkEndMs,
        FIRST_DROP.earthIn[0] + FIRST_DROP.dropAfterEarthMs,
      ),
    );
    expect(FULL.releaseAt).toBe(FULL.dropAt + FIRST_DROP.swellMs + FIRST_DROP.hangMs);
    // 600 points per second squared: 120 points in about 0.63 s (slow: a ball falls it in 0.16 s).
    expect(FULL.fallMs).toBeCloseTo(Math.sqrt((2 * 120) / FIRST_DROP.gravity) * 1000, 6);
    expect(FULL.impactAt).toBe(FULL.releaseAt + FULL.fallMs);
  });

  it('accelerates the drop all the way down, and lands it exactly on the earth at the impact', () => {
    let y = dropLook(FULL.releaseAt, FULL, 0).y;
    let step = 0;
    expect(y).toBe(FIRST_DROP.hangSag);
    for (let t = FULL.releaseAt + 16; t < FULL.impactAt; t += 16) {
      const look = dropLook(t, FULL, 0);
      expect(look.opacity).toBe(1);
      expect(look.y).toBeGreaterThanOrEqual(y);
      expect(look.y - y).toBeGreaterThanOrEqual(step - 1e-9);
      step = look.y - y;
      y = look.y;
    }
    expect(dropLook(FULL.impactAt - 0.001, FULL, 0).y).toBeCloseTo(120, 1);
    expect(dropLook(FULL.impactAt, FULL, 0).opacity).toBe(0);
    // Before it forms there is no drop; forming, it is never a point (animate skill: no scale 0).
    expect(dropLook(FULL.dropAt - 1, FULL, 0).opacity).toBe(0);
    expect(dropLook(FULL.dropAt + 1, FULL, 0).scaleX).toBeGreaterThanOrEqual(
      FIRST_DROP.dropScaleFrom,
    );
  });

  it('keeps the night whole until the impact, then lets the dawn rise in 2.1 s', () => {
    expect(nightAt(0, FULL, 0)).toBe(1);
    expect(nightAt(FULL.impactAt, FULL, 0)).toBe(1);
    expect(nightAt(FULL.impactAt + FIRST_DROP.dawnMs / 2, FULL, 0)).toBeCloseTo(0.5, 5);
    expect(nightAt(FULL.impactAt + FIRST_DROP.dawnMs, FULL, 0)).toBe(0);
    expect(dawnAt(FULL.impactAt + FIRST_DROP.dawnMs, FULL)).toBe(1);
  });

  it('takes the launch’s water away first, over a darker dawn: never through grey', () => {
    expect(nightLayers(1)).toEqual({ water: 1, preDawn: 1 });
    // Half way: the water is nearly gone, the low dawn still covers the bright one.
    expect(nightLayers(0.5).water).toBeLessThan(0.1);
    expect(nightLayers(0.5).preDawn).toBeGreaterThan(0.8);
    expect(nightLayers(0)).toEqual({ water: 0, preDawn: 0 });
  });

  it('brings the earth out of the shadow before the drop, and lights it at the impact', () => {
    expect(earthAt(0, FULL, 0)).toBe(0);
    expect(earthAt(FIRST_DROP.earthIn[1], FULL, 0)).toBeCloseTo(FIRST_DROP.earthNight, 6);
    expect(earthAt(FULL.impactAt, FULL, 0)).toBeCloseTo(FIRST_DROP.earthNight, 6);
    expect(earthAt(FULL.impactAt + FIRST_DROP.earthLitMs, FULL, 0)).toBe(1);
  });

  it('sends one ring of light across the ground from the impact, never from a point', () => {
    expect(ringLook(FULL.impactAt - 1, FULL, 0).opacity).toBe(0);
    const start = ringLook(FULL.impactAt + 40, FULL, 0);
    expect(start.opacity).toBeGreaterThan(0);
    expect(start.scale).toBeGreaterThan(FIRST_DROP.ringFrom);
    const end = ringLook(FULL.impactAt + FIRST_DROP.ringMs, FULL, 0);
    expect(end.opacity).toBe(0);
    expect(end.scale).toBeCloseTo(FIRST_DROP.ringFrom + FIRST_DROP.ringReach, 6);
  });

  it('shows the complete garden for about a second and a half, then nothing of it', () => {
    const { mirageDelayMs, mirageInMs, mirageHoldMs, mirageOutMs } = FIRST_DROP;
    const shown = (t: number) => mirageLook(FULL.impactAt + t, FULL, 0).opacity;
    expect(shown(-1)).toBe(0);
    expect(shown(mirageDelayMs + mirageInMs + mirageHoldMs / 2)).toBeGreaterThan(0.8);
    expect(shown(mirageDelayMs + mirageInMs + mirageHoldMs + mirageOutMs)).toBe(0);
    // More than half there from 0.2 s to 1.6 s after the impact: the mirage is seen ~1.5 s.
    const seen = Array.from({ length: 300 }, (_, k) => k * 10).filter((t) => shown(t) > 0.5);
    const seenMs = (seen[seen.length - 1] ?? 0) - (seen[0] ?? 0);
    expect(seenMs).toBeGreaterThan(1200);
    expect(seenMs).toBeLessThan(1800);
    expect(FULL.mirageGoneAt).toBe(
      FULL.impactAt + mirageDelayMs + mirageInMs + mirageHoldMs + mirageOutMs,
    );
  });

  it('leaves the plan of the garden traced in gold and a sprout, then the words', () => {
    expect(planLook(FULL.impactAt, FULL, 0)).toEqual({ draw: 0, opacity: 0 });
    expect(planLook(FULL.impactAt + FIRST_DROP.plan[1], FULL, 0)).toEqual({ draw: 1, opacity: 1 });
    expect(sproutLook(FULL.impactAt, FULL, 0).opacity).toBe(0);
    expect(sproutLook(FULL.impactAt + 2000, FULL, 0)).toEqual({ opacity: 1, scale: 1 });
    // « Une terre nue. » comes as the mirage leaves; then its sentence, the dots, the hint.
    const at = (piece: 'title' | 'text' | 'dots' | 'hint', t: number) =>
      wordsArrival(piece, FULL.impactAt + t, FULL, 0);
    expect(at('title', FIRST_DROP.titleDelayMs)).toBe(0);
    expect(at('title', FIRST_DROP.titleDelayMs + FIRST_DROP.wordMs)).toBe(1);
    expect(at('text', FIRST_DROP.titleDelayMs + FIRST_DROP.wordMs)).toBeLessThan(1);
    expect(at('dots', FIRST_DROP.textDelayMs)).toBe(0);
    expect(at('hint', FIRST_DROP.dotsDelayMs)).toBe(0);
    for (const piece of ['title', 'text', 'dots', 'hint'] as const) {
      expect(wordsArrival(piece, FULL.endAt, FULL, 0)).toBe(1);
    }
  });

  it('ends in the dawn state: everything of the moment gone, everything of the page there', () => {
    const t = FULL.endAt;
    expect(nightAt(t, FULL, 0)).toBe(0);
    expect(earthAt(t, FULL, 0)).toBe(1);
    expect(dropLook(t, FULL, 0).opacity).toBe(0);
    expect(ringLook(t, FULL, 0).opacity).toBe(0);
    expect(mirageLook(t, FULL, 0).opacity).toBe(0);
    expect(planLook(t, FULL, 0)).toEqual({ draw: 1, opacity: 1 });
    expect(sproutLook(t, FULL, 0)).toEqual({ opacity: 1, scale: 1 });
    expect(inkWholeAt(t, FULL, 0)).toBe(1);
  });
});

describe('a tap during the sequence jumps to the dawn state', () => {
  // `skip` goes from 0 to 1 in 320 ms once the person has touched the screen (use-first-drop.ts).
  const moments = [
    0,
    400,
    INK.rasmEnd,
    FULL.dropAt + 100,
    FULL.releaseAt + 200,
    FULL.impactAt + 300,
  ];

  it.each(moments)('from %d ms: the page is in its dawn state when the skip is whole', (t) => {
    expect(nightAt(t, FULL, 1)).toBe(0);
    expect(earthAt(t, FULL, 1)).toBe(1);
    expect(dropLook(t, FULL, 1).opacity).toBe(0);
    expect(ringLook(t, FULL, 1).opacity).toBe(0);
    expect(mirageLook(t, FULL, 1).opacity).toBe(0);
    expect(planLook(t, FULL, 1)).toEqual({ draw: 1, opacity: 1 });
    expect(sproutLook(t, FULL, 1)).toEqual({ opacity: 1, scale: 1 });
    expect(inkWholeAt(t, FULL, 1)).toBe(1);
    expect(signLook(t, INK.ayah, 'ayah', 1)).toEqual({ opacity: 1, scale: 1, rise: 0, turn: 0 });
    for (const piece of ['title', 'text', 'dots', 'hint'] as const) {
      expect(wordsArrival(piece, t, FULL, 1)).toBe(1);
    }
  });

  it('gets there without a jump: every value moves a little for a little of the skip', () => {
    const t = FULL.releaseAt - 10;
    expect(nightAt(t, FULL, 0.02)).toBeGreaterThan(0.95);
    expect(earthAt(t, FULL, 0.02)).toBeLessThan(earthAt(t, FULL, 0) + 0.03);
    expect(dropLook(t, FULL, 0.02).opacity).toBeGreaterThan(0.95);
  });

  it('is a state the hook can only leave forwards', () => {
    const walk = (phase: FirstDropPhase, ...events: Parameters<typeof advanceFirstDrop>[1][]) =>
      events.reduce(advanceFirstDrop, phase);
    // The launch's water covers the page: the clock waits, a touch changes nothing yet.
    expect(walk('waiting', 'touched')).toBe('waiting');
    expect(walk('waiting', 'uncovered')).toBe('playing');
    // A touch, or the page turned: the moment resolves into the dawn; then it is over.
    expect(walk('playing', 'touched')).toBe('resolving');
    expect(walk('playing', 'page-left')).toBe('resolving');
    expect(walk('resolving', 'touched')).toBe('resolving');
    expect(walk('playing', 'ended')).toBe('done');
    expect(walk('resolving', 'ended')).toBe('done');
    // Over is over: coming back to the first page does not play it again.
    expect(walk('done', 'uncovered', 'touched', 'page-left', 'ended')).toBe('done');
    expect(walk('absent', 'uncovered', 'touched', 'ended')).toBe('absent');
  });
});

describe('only when the introduction opens on its first page', () => {
  it('plays at the first launch, and again when the introduction is opened from the settings', () => {
    expect(opensWithFirstDrop({ initialPage: 0, isLaunchCovering: true })).toBe('waiting');
    // Réglages › Présentation: no launch in front of it, it plays at once.
    expect(opensWithFirstDrop({ initialPage: 0, isLaunchCovering: false })).toBe('playing');
  });

  it('never plays on another page (the iOS check opens them one by one)', () => {
    for (const initialPage of [1, 2, 5, 10]) {
      expect(opensWithFirstDrop({ initialPage, isLaunchCovering: false })).toBe('absent');
      expect(opensWithFirstDrop({ initialPage, isLaunchCovering: true })).toBe('absent');
    }
  });
});

describe('with Reduce Motion: a crossfade, no stroke and no slow drop', () => {
  it('fades the whole basmala in, with no pen', () => {
    expect(inkWholeAt(FIRST_DROP.reduced.inkFade[0], REDUCED, 0)).toBe(0);
    expect(inkWholeAt(FIRST_DROP.reduced.inkFade[1], REDUCED, 0)).toBe(1);
    expect(REDUCED.reduced).toBe(true);
  });

  it('has no drop, no ring and no mirage at any time', () => {
    for (let t = 0; t <= REDUCED.endAt; t += 20) {
      expect(dropLook(t, REDUCED, 0).opacity).toBe(0);
      expect(ringLook(t, REDUCED, 0).opacity).toBe(0);
      expect(mirageLook(t, REDUCED, 0).opacity).toBe(0);
    }
  });

  it('crossfades the night into the dawn in 0.6 s, the plan and the sprout fading in whole', () => {
    const at = FIRST_DROP.reduced.impactMs;
    expect(REDUCED.impactAt).toBe(at);
    expect(nightAt(at, REDUCED, 0)).toBe(1);
    expect(nightAt(at + FIRST_DROP.reduced.dawnMs, REDUCED, 0)).toBe(0);
    // Nothing is traced or grows: the plan is whole and the sprout at its size, only their opacity changes.
    for (let t = 0; t <= REDUCED.endAt; t += 20) {
      expect(planLook(t, REDUCED, 0).draw).toBe(1);
      expect(sproutLook(t, REDUCED, 0).scale).toBe(1);
    }
    expect(planLook(REDUCED.endAt, REDUCED, 0).opacity).toBe(1);
    expect(REDUCED.endAt).toBeLessThan(FULL.endAt);
  });
});
