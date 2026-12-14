/**
 * D160 : le cheveu de la caméra, sur le chemin de l'appli. La surface de l'accueil (la vraie), le vrai
 * moteur, le vrai `WebGLRenderer` de three.js sur un faux GL qui note tout et déclare les uniformes,
 * avec la file d'expo-gl (`flushEXP`) : la 1re image est mise en file, la 2e part une fois la 1re à
 * l'écran, puis les suivantes. Ce que reçoit le programme de l'eau à chaque image ; ce que la surface
 * dit à l'interface (les ancres des bulles, sans cheveu) ; la version du contrôle (`normal`, appel pour
 * appel comme l'appli ; `settled-first` avec le cheveu ; `settled-first-no-nudge`, le témoin, sans).
 */
import type { FrameAnchor } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { readGardenModel } from '../garden-model';
import { GardenSurface, type GardenAnchors } from '../garden-surface';
import { parseGlb } from '../glb';
import type { CheckFrames } from '../ground-check';
import { createCheckFrames, type GroundVariant } from '../ground-experiment';
import { projectGardenPoint } from '../project-point';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';
import { recordingGl, type GlCall } from '../test-support/recording-gl';

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const SIZE = { width: 393, height: 852 };
/** The home's room, measured before the first frame: the order that lost the lake (D158). */
const MEASURED: FrameAnchor = { kind: 'stage', widthShare: 0.84, centerYShare: 0.43 };
const WATER = 'uSunPath';
const FRAMES = 6;

/** A clock that moves on by the settling time at each reading: a held first frame goes next asking. */
function steppingClock(): () => number {
  let ms = 0;
  return () => (ms += GARDEN_3D.groundCheck.settledMs);
}

/** The home's garden drawn `FRAMES` times, the app's way or the check's (`variant`). */
function homeFrames(variant?: GroundVariant) {
  const recording = recordingGl({ uniforms: true });
  const frames = fakeFrames();
  const told: (GardenAnchors | null)[] = [];
  const checkFrames: CheckFrames | undefined =
    variant === undefined
      ? undefined
      : createCheckFrames(variant, GARDEN_3D.groundCheck.watchedFrames, steppingClock());
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    anchor: MEASURED,
    frames: frames.scheduler,
    checkFrames,
  });
  view.setSize(SIZE);
  view.setGround('lake');
  view.setStage({ count: 1, water: 2, foliage: 0 });
  view.setAnchorListener((anchors) => told.push(anchors));
  const quiet = [
    jest.spyOn(console, 'warn').mockImplementation(() => undefined),
    jest.spyOn(console, 'error').mockImplementation(() => undefined),
  ];
  try {
    view.attach(recording.gl as never, MODEL);
    // A `settled-…` variant holds the first frame at the first asking: asked again.
    if (variant?.startsWith('settled-') === true) view.settle();
    // The first frame on screen: the second is drawn at once (what changed meanwhile, D117).
    frames.advance(16);
    while (byFrame(recording.calls).length < FRAMES) view.settle();
  } finally {
    for (const spy of quiet) spy.mockRestore();
  }
  return { ...recording, view, told, checkFrames };
}

type Home = ReturnType<typeof homeFrames>;

/** The GL calls of each frame, cut at `endFrameEXP`. */
function byFrame(calls: readonly GlCall[]): GlCall[][] {
  const frames: GlCall[][] = [[]];
  for (const call of calls) {
    frames[frames.length - 1]?.push(call);
    if (call[0] === 'endFrameEXP') frames.push([]);
  }
  return frames.slice(0, -1);
}

/** For each frame, the values of `uniform` sent to the water's program, or null. */
function sentToWater(home: Home, uniform: string): (unknown[] | null)[] {
  const water = home.programs().filter((program) => home.sourceOf(program).includes(WATER));
  expect(water).toHaveLength(1);
  return byFrame(home.calls).map((calls) => {
    const call = calls.find(([name, location]) => {
      const info = name.startsWith('uniform') ? home.locationInfo(location) : undefined;
      return info !== undefined && info.program === water[0] && info.name === uniform;
    });
    return call === undefined ? null : (call[call.length - 1] as unknown[]);
  });
}

/** The GL calls, each object named by its first appearance; the errors read left out. */
function plainCalls(calls: readonly GlCall[]): string[] {
  const ids = new Map<unknown, number>();
  const plain = (value: unknown): unknown => {
    if (typeof value === 'function') return 'function';
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(plain);
    if (ArrayBuffer.isView(value)) return `#view${(value as unknown as ArrayLike<number>).length}`;
    if (!ids.has(value)) ids.set(value, ids.size);
    return `#${ids.get(value)}`;
  };
  return calls
    .filter(([name]) => name !== 'getError')
    .map((call) => JSON.stringify(call.map(plain)));
}

const sentAt = (sent: readonly (unknown[] | null)[]) => sent.map((values) => values !== null);

describe('the camera’s hair on the home’s path (D160)', () => {
  it('the app: the second frame sends the water another projection and reflection, the third the first ones again, then nothing', () => {
    const home = homeFrames();
    for (const uniform of ['projectionMatrix', 'textureMatrix']) {
      const sent = sentToWater(home, uniform);
      expect(sentAt(sent)).toEqual([true, true, true, false, false, false]);
      expect(sent[1]).not.toEqual(sent[0]);
      expect(sent[2]).toEqual(sent[0]);
    }
  });

  it('the garden dries during the session: the frame after the earth’s first sends it another projection, the next the first one again', () => {
    const home = homeFrames();
    const quiet = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      // Drawn at once (no render loop here): the earth's first frame, then two more.
      home.view.setGround('dry');
      home.view.settle();
      home.view.settle();
      home.view.settle();
    } finally {
      quiet.mockRestore();
    }
    const earth = home.programs().filter((program) => home.sourceOf(program).includes('uUnder'));
    expect(earth).toHaveLength(1);
    const sent = byFrame(home.calls).map((calls) => {
      const call = calls.find(([name, location]) => {
        const info = name.startsWith('uniform') ? home.locationInfo(location) : undefined;
        return info !== undefined && info.program === earth[0] && info.name === 'projectionMatrix';
      });
      return call === undefined ? null : (call[call.length - 1] as unknown[]);
    });
    expect(sentAt(sent)).toEqual([...Array(FRAMES).fill(false), true, true, true, false]);
    expect(sent[FRAMES + 1]).not.toEqual(sent[FRAMES]);
    expect(sent[FRAMES + 2]).toEqual(sent[FRAMES]);
  });

  it('the interface is told the anchors of the frame without the hair, once', () => {
    const home = homeFrames();
    const orbit = home.view.controller.orbit;
    const centre = projectGardenPoint(orbit, MEASURED, SIZE, GARDEN_3D.centreAnchor);
    expect(home.told).toHaveLength(1);
    expect(home.told[0]?.centre).toEqual(centre);
  });

  it('the check’s « normal » asks the GL exactly what the app asks, the hair included', () => {
    const app = homeFrames();
    const check = homeFrames('normal');
    expect(plainCalls(check.calls)).toEqual(plainCalls(app.calls));
    expect(check.checkFrames?.eventsLine()).toMatch(/[ ,=]nudge:2@/);
  });

  it('« settled-first » keeps the wrong order forced, with the app’s hair at its second frame', () => {
    const home = homeFrames('settled-first');
    expect(sentAt(sentToWater(home, 'projectionMatrix'))).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(home.checkFrames?.eventsLine()).toMatch(/[ ,]held:[\d.]+@[\d.]+,.*nudge:2@/);
  });

  it('« settled-first-no-nudge », the control: the same order, the hair cut; the water’s projection sent in the first frame only', () => {
    const home = homeFrames('settled-first-no-nudge');
    expect(sentAt(sentToWater(home, 'projectionMatrix'))).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(home.checkFrames?.eventsLine()).not.toMatch(/[ ,=]nudge:/);
    expect(home.checkFrames?.eventsLine()).toMatch(/[ ,]held:/);
  });
});
