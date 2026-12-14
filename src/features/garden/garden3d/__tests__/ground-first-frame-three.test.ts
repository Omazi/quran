/**
 * D158 : le lac 3D qui manque quand la pièce de l'accueil était déjà mesurée à la première image.
 * Ce que three.js (r187) envoie vraiment au programme de l'eau, image après image, sur un contexte
 * qui ne dessine rien mais note tout et déclare les uniformes de chaque programme (lus dans ses
 * shaders). three.js garde, pour chaque programme, la dernière valeur envoyée de chaque uniforme
 * et ne la renvoie que si elle change : un envoi perdu par le GL à la première image n'est refait
 * que si la valeur bouge. Ici, ce qui bouge dans chacun des deux ordres vus au simulateur, et ce
 * que refait chaque variante de l'essai.
 *
 * D160 : ces images ne disent pas au moteur qu'elles sont dessinées (`frameDrawn`) : c'est three.js
 * sans le cheveu de la caméra, ce que l'appli faisait avant D160. Avec le cheveu, sur le chemin de
 * l'appli : `garden-surface-hair.test.ts` et `camera-hair-three.test.ts`.
 */
import type * as THREE from 'three';

import type { FrameAnchor } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { createGardenRenderer, drawFrame } from '../garden-renderer';
import { readGardenModel } from '../garden-model';
import { buildGardenThree } from '../garden-three';
import { createCheckFrames, type GroundVariant } from '../ground-experiment';
import { parseGlb } from '../glb';
import { shippedGardenBytes } from '../test-support/shipped-model';
import { recordingGl, type GlCall } from '../test-support/recording-gl';

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const ORBIT = { azimuth: Math.PI / 4, elevation: 0.66, zoom: 1, panX: 0, panY: 0 };
const ASPECT = 0.46;
/** The frame before the room is measured, then the measured one (as on the simulator: 529, 472). */
const UNMEASURED: FrameAnchor = { kind: 'stage', widthShare: 0.94, centerYShare: 0.47 };
const MEASURED: FrameAnchor = { kind: 'stage', widthShare: 0.84, centerYShare: 0.43 };

function garden() {
  const recording = recordingGl({ uniforms: true });
  const renderer = createGardenRenderer(recording.gl as never);
  const three = buildGardenThree(MODEL);
  three.setLiving(true);
  three.setGround('lake');
  return { ...recording, renderer, three };
}

type Garden = ReturnType<typeof garden>;

/** Draws `anchors.length` frames, each with its frame given first, as the app's `setOrbit` does. */
function drawFrames(g: Garden, anchors: readonly FrameAnchor[], draw: (k: number) => void) {
  const quiet = [
    jest.spyOn(console, 'warn').mockImplementation(() => undefined),
    jest.spyOn(console, 'error').mockImplementation(() => undefined),
  ];
  try {
    anchors.forEach((anchor, k) => {
      g.three.setOrbit(ORBIT, ASPECT, anchor);
      draw(k);
    });
  } finally {
    for (const spy of quiet) spy.mockRestore();
  }
}

const appFrame = (g: Garden) => () =>
  drawFrame(
    g.renderer,
    g.gl as never,
    g.three.scene,
    g.three.camera,
    g.three.fade,
    g.three.backdrop,
  );

/** The GL calls of each frame, cut at `endFrameEXP`. */
function byFrame(calls: readonly GlCall[]): GlCall[][] {
  const frames: GlCall[][] = [[]];
  for (const call of calls) {
    frames[frames.length - 1]?.push(call);
    if (call[0] === 'endFrameEXP') frames.push([]);
  }
  return frames.slice(0, -1);
}

/** The programs whose fragment shader holds `marker`: the water's (`uSunPath`). */
function programsWith(g: Garden, marker: string): unknown[] {
  return g.programs().filter((program) => g.sourceOf(program).includes(marker));
}

/** For each frame, the uniforms sent to the programs given, by name. */
function uniformsSent(g: Garden, programs: readonly unknown[]): string[][] {
  return byFrame(g.calls).map((frame) =>
    frame.flatMap(([name, location]) => {
      if (!name.startsWith('uniform')) return [];
      const info = g.locationInfo(location);
      return info !== undefined && programs.includes(info.program) ? [info.name] : [];
    }),
  );
}

const WATER = 'uSunPath';
const repeat = <T>(value: T, count: number) => Array.from({ length: count }, () => value);

describe('what three.js sends to the water’s program, frame after frame (D158)', () => {
  it('the frame measured before the first frame: the water’s projection is sent once, in the first frame only', () => {
    const g = garden();
    drawFrames(g, repeat(MEASURED, 6), appFrame(g));
    const water = programsWith(g, WATER);
    expect(water).toHaveLength(1);
    const sent = uniformsSent(g, water);
    expect(sent[0]).toEqual(
      expect.arrayContaining(['projectionMatrix', 'uSpread', 'uFade', 'uDir', 'textureMatrix']),
    );
    expect(sent.map((names) => names.includes('projectionMatrix'))).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    // Nothing that shapes the water's alpha is ever sent again: the GL keeps what it got first.
    for (const names of sent.slice(1)) {
      expect(names.filter((name) => ['uSpread', 'uFade', 'uDir', 'uSpan'].includes(name))).toEqual(
        [],
      );
    }
  });

  it('the frame measured after the first frame: the water’s projection and reflection are sent again in the second', () => {
    const g = garden();
    drawFrames(g, [UNMEASURED, ...repeat(MEASURED, 5)], appFrame(g));
    const sent = uniformsSent(g, programsWith(g, WATER));
    expect(sent.map((names) => names.includes('projectionMatrix'))).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(sent[1]).toEqual(expect.arrayContaining(['projectionMatrix', 'textureMatrix']));
  });
});

/** A clock that moves on by the settling time at each reading: a held first frame goes next asking. */
function steppingClock(): () => number {
  let ms = 0;
  return () => (ms += GARDEN_3D.groundCheck.settledMs);
}

/** The check's frames, drawn as the home asks for them: again while the first is held. */
function checkFrame(g: Garden, variant: GroundVariant, anchors: readonly FrameAnchor[]) {
  const frames = createCheckFrames(variant, GARDEN_3D.groundCheck.watchedFrames, steppingClock());
  return {
    frames,
    draw: (k: number) => {
      const view = { anchor: anchors[k] ?? MEASURED, zoom: ORBIT.zoom };
      for (let tries = 0; tries < 3; tries += 1) {
        if (frames.draw(g.renderer, g.gl as never, g.three, undefined, view)) return;
      }
      throw new Error(`frame ${k + 1} never drawn`);
    },
  };
}

function settledRun(variant: GroundVariant, count = 6) {
  const g = garden();
  const anchors = repeat(MEASURED, count);
  const check = checkFrame(g, variant, anchors);
  drawFrames(g, anchors, check.draw);
  return { ...g, frames: check.frames };
}

const HEAL = GARDEN_3D.groundCheck.healFrame;
const atHeal = (count: number, also: readonly number[] = []) =>
  Array.from({ length: count }, (_, k) => k === 0 || k + 1 === HEAL || also.includes(k + 1));

describe('the variants of D158 on the real three.js: what each sends to the water’s program', () => {
  it('« settled-first » sends what the app sends when its room was measured first: the water’s uniforms in the first frame only', () => {
    const run = settledRun('settled-first');
    const sent = uniformsSent(run, programsWith(run, WATER));
    expect(sent.map((names) => names.length > 0)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(run.frames.errors()).toEqual([]);
  });

  it('« settled-ground-later »: no water in the first frame; its program made and all its uniforms sent in the second', () => {
    const run = settledRun('settled-ground-later');
    const sent = uniformsSent(run, programsWith(run, WATER));
    expect(sent[0]).toEqual([]);
    expect(sent[1]).toEqual(expect.arrayContaining(['projectionMatrix', 'uSpread', 'uFade']));
    expect(sent.slice(2).every((names) => names.length === 0)).toBe(true);
    // The ground is in the scene again, as it was.
    expect(run.three.ground.inspect().isGroupVisible).toBe(true);
  });

  it(`« settled-heal-camera »: the water’s projection and reflection sent again at frame ${HEAL}, and once more as it comes back`, () => {
    const run = settledRun('settled-heal-camera');
    const sent = uniformsSent(run, programsWith(run, WATER));
    expect(sent.map((names) => names.includes('projectionMatrix'))).toEqual(atHeal(6, [HEAL + 1]));
    expect(sent[HEAL - 1]).toEqual(expect.arrayContaining(['projectionMatrix', 'textureMatrix']));
    // Nothing else of the water: its alpha's uniforms are not what this one tries.
    expect(sent[HEAL - 1]).not.toContain('uSpread');
  });

  it(`« settled-heal-uniforms »: at frame ${HEAL}, every uniform the water’s program got in the first frame, sent again`, () => {
    const run = settledRun('settled-heal-uniforms');
    const sent = uniformsSent(run, programsWith(run, WATER));
    expect(sent.map((names) => names.length > 0)).toEqual(atHeal(6));
    expect([...(sent[HEAL - 1] ?? [])].sort()).toEqual([...(sent[0] ?? [])].sort());
    expect(run.frames.eventsLine()).toMatch(/[ ,]heal:uniforms:\d+@/);
  });

  it(`« settled-heal-dispose »: at frame ${HEAL}, a new program for the water, which gets all its uniforms`, () => {
    const run = settledRun('settled-heal-dispose');
    const water = programsWith(run, WATER);
    expect(water).toHaveLength(2);
    const second = uniformsSent(run, water.slice(1));
    expect(second.map((names) => names.length > 0)).toEqual(
      atHeal(6).map((_, k) => k + 1 === HEAL),
    );
    expect([...(second[HEAL - 1] ?? [])].sort()).toEqual(
      [...(uniformsSent(run, water.slice(0, 1))[0] ?? [])].sort(),
    );
  });

  it('what the brief also proposed sends nothing new to the water: the ground hidden one frame, or its materials’ `needsUpdate`', () => {
    for (const change of ['hide', 'needsUpdate'] as const) {
      const g = garden();
      const materials = g.three.ground.materials();
      drawFrames(g, repeat(MEASURED, 6), (k) => {
        const group = g.three.ground.group;
        if (change === 'hide') group.visible = k + 1 !== HEAL;
        if (change === 'needsUpdate' && k + 1 === HEAL) {
          materials.water.needsUpdate = true;
          materials.earth.needsUpdate = true;
        }
        appFrame(g)();
      });
      const water = programsWith(g, WATER);
      // Same program: three.js keeps it (same key), and with it what it believes it sent.
      expect(water).toHaveLength(1);
      expect(uniformsSent(g, water).map((names) => names.length > 0)).toEqual([
        true,
        false,
        false,
        false,
        false,
        false,
      ]);
    }
  });
});

describe('the GL’s errors around the ground’s own draw, in the first frames (D158)', () => {
  it('« normal » asks the GL exactly what it asked before D158, errors read included: after each pass only', () => {
    const g = garden();
    const frames = createCheckFrames('normal');
    drawFrames(g, repeat(MEASURED, 4), () => {
      frames.draw(g.renderer, g.gl as never, g.three, undefined, { anchor: MEASURED, zoom: 1 });
    });
    // before, sky, clear-depth, garden, present in the first three frames (the home garden has no
    // fade), none after: the reading of `present` comes after `endFrameEXP`, in the next cut.
    expect(
      byFrame(g.calls).map((calls) => calls.filter(([name]) => name === 'getError').length),
    ).toEqual([4, 5, 5, 1]);
  });

  it('an error the water’s own draw raises is read right after it, as the ground’s step', () => {
    const g = garden();
    const anchors = repeat(MEASURED, 4);
    const check = checkFrame(g, 'settled-first-errors', anchors);
    // The water's draw raises INVALID_OPERATION, in every frame. three.js calls the mesh's
    // `onBeforeRender` (the reflection drawn there), then its material's (where this sets the
    // error), then draws it, then calls the mesh's `onAfterRender`.
    let raised = 0;
    const material = g.three.ground.materials().water as THREE.ShaderMaterial;
    material.onBeforeRender = () => {
      raised = 1282;
    };
    const getError = g.gl.getError.bind(g.gl);
    Object.assign(g.gl, {
      getError: () => {
        const error = raised;
        raised = 0;
        return error !== 0 ? error : getError();
      },
    });
    drawFrames(g, anchors, check.draw);
    expect(check.frames.glSteps()).toEqual({
      watched: 3,
      errors: [1, 2, 3].map((frame) => ({
        context: 1,
        frame,
        step: 'garden.ground',
        codes: [1282],
      })),
    });
  });
});
