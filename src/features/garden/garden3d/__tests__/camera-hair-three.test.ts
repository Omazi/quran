/**
 * D160 : le cheveu de la caméra. Au simulateur (D158), le lac manque tant que la projection envoyée
 * au programme de l'eau n'a jamais changé de valeur après son premier dessin ; une image au cadre un
 * cheveu plus large (`settled-heal-camera`) le fait revenir. D161 : le cheveu imite le seul cas
 * toujours bon (la pièce mesurée après la 1re image) : dès la 2e image dessinée d'un contexte GL, le
 * cadre est un cheveu plus large et le RESTE ; à chaque vrai changement de sorte de sol, l'image qui
 * suit le premier dessin du nouveau sol bascule le cheveu (porté → retiré, retiré → porté), et ça reste.
 *
 * Mesuré ici sur le vrai three.js (r187), sur un faux GL qui déclare les uniformes de chaque
 * programme et garde les valeurs envoyées : ce que reçoivent les programmes de l'eau et de la terre,
 * image après image, dans l'ordre « mesuré » (le même cadre dès la 1re image) qui perdait le lac.
 */
import { GARDEN_3D } from '../config';
import { createGardenRenderer, drawFrame } from '../garden-renderer';
import { readGardenModel } from '../garden-model';
import { buildGardenThree } from '../garden-three';
import { frustumOf, type FrameAnchor } from '../camera-rig';
import { parseGlb } from '../glb';
import { shippedGardenBytes } from '../test-support/shipped-model';
import { recordingGl, type GlCall } from '../test-support/recording-gl';

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const ORBIT = { azimuth: Math.PI / 4, elevation: 0.66, zoom: 1, panX: 0, panY: 0 };
const ASPECT = 0.46;
const MEASURED: FrameAnchor = { kind: 'stage', widthShare: 0.84, centerYShare: 0.43 };
const WATER = 'uSunPath';
const EARTH = 'uUnder';

function garden() {
  const recording = recordingGl({ uniforms: true });
  const renderer = createGardenRenderer(recording.gl as never);
  const three = buildGardenThree(MODEL);
  three.setLiving(true);
  three.setGround('lake');
  return { ...recording, renderer, three };
}

type Garden = ReturnType<typeof garden>;

/**
 * One frame as the home's surface draws it: the orbit given, the frame drawn, the engine told the
 * frame was drawn. `before` runs first (a change of ground between two frames).
 */
function frame(g: Garden, before?: () => void): boolean {
  before?.();
  const worn = g.three.setOrbit(ORBIT, ASPECT, MEASURED);
  const quiet = [
    jest.spyOn(console, 'warn').mockImplementation(() => undefined),
    jest.spyOn(console, 'error').mockImplementation(() => undefined),
  ];
  try {
    drawFrame(
      g.renderer,
      g.gl as never,
      g.three.scene,
      g.three.camera,
      g.three.fade,
      g.three.backdrop,
    );
  } finally {
    for (const spy of quiet) spy.mockRestore();
  }
  g.three.frameDrawn();
  return worn;
}

/** The GL calls of each frame, cut at `endFrameEXP`. */
function byFrame(calls: readonly GlCall[]): GlCall[][] {
  const frames: GlCall[][] = [[]];
  for (const call of calls) {
    frames[frames.length - 1]?.push(call);
    if (call[0] === 'endFrameEXP') frames.push([]);
  }
  return frames.slice(0, -1);
}

const programsWith = (g: Garden, marker: string) =>
  g.programs().filter((program) => g.sourceOf(program).includes(marker));

/** For each frame, the values of `uniform` sent to the program whose shaders hold `marker`. */
function sentTo(g: Garden, marker: string, uniform: string): (number[] | null)[] {
  const programs = programsWith(g, marker);
  expect(programs).toHaveLength(1);
  return byFrame(g.calls).map((calls) => {
    const sent = calls.filter(([name, location]) => {
      if (!name.startsWith('uniform')) return false;
      const info = g.locationInfo(location);
      return info !== undefined && info.program === programs[0] && info.name === uniform;
    });
    expect(sent.length).toBeLessThanOrEqual(1);
    const call = sent[0];
    return call === undefined ? null : (call[call.length - 1] as number[]);
  });
}

const sidesOf = (g: Garden) => {
  const { camera } = g.three;
  return [camera.left, camera.right, camera.top, camera.bottom];
};

describe('the hair of the camera (D160, D161), on the real three.js', () => {
  it('the hair is one in ten thousand, the value the trial of D158 tried', () => {
    expect(GARDEN_3D.cameraHair).toBe(1e-4);
    expect(GARDEN_3D.cameraHair).toBe(GARDEN_3D.groundCheck.healNudge);
  });

  it('the frame measured before the first frame: the second frame sends the water another projection and reflection, then nothing ever again', () => {
    const g = garden();
    const worn = Array.from({ length: 6 }, () => frame(g));
    expect(worn).toEqual([false, true, true, true, true, true]);
    for (const uniform of ['projectionMatrix', 'textureMatrix']) {
      const sent = sentTo(g, WATER, uniform);
      expect(sent.map((values) => values !== null)).toEqual([
        true,
        true,
        false,
        false,
        false,
        false,
      ]);
      expect(sent[1]).not.toEqual(sent[0]);
    }
  });

  it('the first frame is exactly the frame of `frustumOf`; from the second on, the frame is a hair wider and stays so', () => {
    const g = garden();
    const plain = frustumOf(ORBIT, ASPECT, MEASURED);
    const wider = 1 + GARDEN_3D.cameraHair;
    const hair = [plain.left, plain.right, plain.top, plain.bottom].map((side) => side * wider);
    expect(g.three.setOrbit(ORBIT, ASPECT, MEASURED)).toBe(false);
    expect(sidesOf(g)).toEqual([plain.left, plain.right, plain.top, plain.bottom]);
    g.three.frameDrawn();
    for (let k = 0; k < 4; k += 1) {
      expect(g.three.setOrbit(ORBIT, ASPECT, MEASURED)).toBe(true);
      expect(sidesOf(g)).toEqual(hair);
      g.three.frameDrawn();
    }
  });

  it('an orbit given without a frame drawn (a first frame held, an empty buffer) does not count: the hair waits for the first frame drawn', () => {
    const g = garden();
    // Nothing drawn yet: the first frame is never the hair's.
    expect(g.three.setOrbit(ORBIT, ASPECT, MEASURED)).toBe(false);
    expect(g.three.setOrbit(ORBIT, ASPECT, MEASURED)).toBe(false);
    frame(g);
    expect(g.three.setOrbit(ORBIT, ASPECT, MEASURED)).toBe(true);
    expect(g.three.setOrbit(ORBIT, ASPECT, MEASURED)).toBe(true);
    expect([frame(g), frame(g), frame(g)]).toEqual([true, true, true]);
  });

  it('a new kind of ground: the frame after its first draw takes the hair off, and it stays off; the earth gets another projection once, then nothing', () => {
    const g = garden();
    for (let k = 0; k < 3; k += 1) frame(g);
    // The garden dries: the earth's program is drawn for the first time at frame 4.
    const worn = [frame(g, () => g.three.setGround('dry')), frame(g), frame(g), frame(g)];
    expect(worn).toEqual([true, false, false, false]);
    const sent = sentTo(g, EARTH, 'projectionMatrix');
    expect(sent.map((values) => values !== null)).toEqual([
      false,
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
    expect(sent[4]).not.toEqual(sent[3]);
  });

  it('each real change of ground turns the hair over again, after the new ground’s first draw', () => {
    const g = garden();
    for (let k = 0; k < 3; k += 1) frame(g);
    const dry = [frame(g, () => g.three.setGround('dry')), frame(g), frame(g)];
    const lake = [frame(g, () => g.three.setGround('lake')), frame(g), frame(g)];
    expect(dry).toEqual([true, false, false]);
    expect(lake).toEqual([false, true, true]);
  });

  it('the same ground told again is no change: the hair stays as it is', () => {
    const g = garden();
    for (let k = 0; k < 3; k += 1) frame(g);
    expect([frame(g, () => g.three.setGround('lake')), frame(g)]).toEqual([true, true]);
  });

  it('a ground that changes before the hair is drawn: the hair waits for the frame after the new ground’s first', () => {
    const g = garden();
    frame(g);
    const worn = [frame(g, () => g.three.setGround('bare')), frame(g), frame(g)];
    expect(worn).toEqual([false, true, true]);
  });

  it('two changes before a frame is drawn turn the hair over once', () => {
    const g = garden();
    for (let k = 0; k < 3; k += 1) frame(g);
    const worn = [
      frame(g, () => {
        g.three.setGround('dry');
        g.three.setGround('bare');
      }),
      frame(g),
      frame(g),
    ];
    expect(worn).toEqual([true, false, false]);
  });
});
