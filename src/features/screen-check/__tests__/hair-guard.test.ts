/**
 * D164, le garde-fou du cheveu de la caméra. Ce que fait le contrôle quand il est lancé pour lui
 * (`-screenCheckHairGuard 1`) : la première image d'un contexte GL attend que le cadre de l'accueil
 * n'ait plus bougé depuis `GARDEN_3D.groundCheck.settledMs`, l'ordre qui perdait le lac (D158) ;
 * c'est ce que faisait la variante `settled-first` de l'essai (D158, D161), qui n'est plus.
 */
import { GARDEN_3D } from '@/features/garden/garden3d/config';
import type { FrameAnchor } from '@/features/garden/garden3d/camera-rig';

import { createFirstFrameHold } from '../hair-guard';

const SETTLED = GARDEN_3D.groundCheck.settledMs;
const UNMEASURED: FrameAnchor = { kind: 'stage', widthShare: 0.94, centerYShare: 0.47 };
const MEASURED: FrameAnchor = { kind: 'stage', widthShare: 0.84, centerYShare: 0.43 };

function clock() {
  let now = 40_000;
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('the first frame hold of the hair’s guard', () => {
  it('waits five seconds, as the trial did', () => {
    expect(SETTLED).toBe(5000);
  });

  it('holds the first frame of a context until the home’s frame has not moved for the settling time', () => {
    const time = clock();
    const hold = createFirstFrameHold(SETTLED, time.now);
    const context = {};
    expect(hold(context, MEASURED)).toBe(true);
    time.advance(SETTLED - 1);
    expect(hold(context, MEASURED)).toBe(true);
    time.advance(1);
    expect(hold(context, MEASURED)).toBe(false);
    // Asked again by a caller that did not draw: still let go.
    expect(hold(context, MEASURED)).toBe(false);
  });

  it('counts the settling time again each time the home’s frame moves (the room measured)', () => {
    const time = clock();
    const hold = createFirstFrameHold(SETTLED, time.now);
    const context = {};
    expect(hold(context, UNMEASURED)).toBe(true);
    time.advance(SETTLED - 1);
    expect(hold(context, MEASURED)).toBe(true);
    time.advance(SETTLED - 1);
    expect(hold(context, MEASURED)).toBe(true);
    time.advance(1);
    expect(hold(context, MEASURED)).toBe(false);
  });

  it('reads a named frame as well as a measured one', () => {
    const time = clock();
    const hold = createFirstFrameHold(SETTLED, time.now);
    const context = {};
    expect(hold(context, 'stage')).toBe(true);
    time.advance(SETTLED - 1);
    expect(hold(context, 'bottom')).toBe(true);
    time.advance(SETTLED);
    expect(hold(context, 'bottom')).toBe(false);
  });

  it('does not take a move below a thousandth of the frame for a move', () => {
    const time = clock();
    const hold = createFirstFrameHold(SETTLED, time.now);
    const context = {};
    expect(hold(context, MEASURED)).toBe(true);
    time.advance(SETTLED - 1);
    expect(hold(context, { ...MEASURED, widthShare: MEASURED.widthShare + 0.0001 })).toBe(true);
    time.advance(1);
    expect(hold(context, MEASURED)).toBe(false);
  });

  it('holds each GL context on its own: a new context waits again', () => {
    const time = clock();
    const hold = createFirstFrameHold(SETTLED, time.now);
    const first = {};
    const second = {};
    expect(hold(first, MEASURED)).toBe(true);
    time.advance(SETTLED);
    expect(hold(first, MEASURED)).toBe(false);
    expect(hold(second, MEASURED)).toBe(true);
    time.advance(SETTLED);
    expect(hold(second, MEASURED)).toBe(false);
  });

  it('says how long it held the first frame, for the line of the photograph (D166)', () => {
    const time = clock();
    const hold = createFirstFrameHold(SETTLED, time.now);
    // Never asked: no GL context has wanted its first frame yet.
    expect(hold.describe()).toBe('guard-held=- guard-contexts=0');
    const context = {};
    hold(context, UNMEASURED);
    time.advance(1200);
    hold(context, MEASURED);
    time.advance(SETTLED - 1);
    hold(context, MEASURED);
    // Still holding: since when.
    expect(hold.describe()).toBe(
      `guard-held=no guard-holding=${1200 + SETTLED - 1}ms guard-contexts=1`,
    );
    time.advance(1);
    hold(context, MEASURED);
    // Let go: from its first ask to the frame let go, the room measured on the way.
    expect(hold.describe()).toBe(`guard-held=${1200 + SETTLED}ms guard-contexts=1`);
    time.advance(30_000);
    hold(context, MEASURED);
    expect(hold.describe()).toBe(`guard-held=${1200 + SETTLED}ms guard-contexts=1`);
  });

  it('tells of the last GL context, and how many there were', () => {
    const time = clock();
    const hold = createFirstFrameHold(SETTLED, time.now);
    const first = {};
    hold(first, MEASURED);
    time.advance(SETTLED);
    hold(first, MEASURED);
    const second = {};
    hold(second, MEASURED);
    time.advance(700);
    expect(hold.describe()).toBe('guard-held=no guard-holding=700ms guard-contexts=2');
  });
});
