/**
 * D160, D161 : le cheveu de la caméra, sur le chemin de l'appli. La surface de l'accueil (la vraie),
 * le vrai moteur, le vrai `WebGLRenderer` de three.js sur un faux GL qui note tout et déclare les
 * uniformes, avec la file d'expo-gl (`flushEXP`) : la 1re image est mise en file, la 2e part une fois
 * la 1re à l'écran, puis les suivantes. Ce que reçoit le programme de l'eau à chaque image ; ce que la
 * surface dit à l'interface (les ancres des bulles, sans cheveu). D164 : le garde-fou du contrôle (la
 * 1re image retenue jusqu'à ce que l'accueil se soit posé) dessine ensuite par le même chemin, appel
 * GL pour appel GL.
 */
import type { FrameAnchor } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { readGardenModel } from '../garden-model';
import { GardenSurface, type GardenAnchors } from '../garden-surface';
import { parseGlb } from '../glb';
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

/**
 * The home's garden drawn `FRAMES` times, the app's way, or with the guard of the check (D164) that
 * holds the first frame at its first asking (`held`).
 */
function homeFrames(held = false) {
  const recording = recordingGl({ uniforms: true });
  const frames = fakeFrames();
  const told: (GardenAnchors | null)[] = [];
  const notes: string[] = [];
  const asked: unknown[][] = [];
  let holding = held;
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    anchor: MEASURED,
    frames: frames.scheduler,
    holdsFirstFrame: held
      ? (...args) => {
          asked.push(args);
          const was = holding;
          holding = false;
          return was;
        }
      : undefined,
    note: (line) => notes.push(line),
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
    // A held first frame is drawn at the next asking.
    if (held) view.settle();
    // The first frame on screen: the second is drawn at once (what changed meanwhile, D117).
    frames.advance(16);
    while (byFrame(recording.calls).length < FRAMES) view.settle();
  } finally {
    for (const spy of quiet) spy.mockRestore();
  }
  return { ...recording, view, told, notes, asked };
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

/** The frames where `sent` holds a value. */
const sentAt = (sent: readonly (unknown[] | null)[]) => sent.map((values) => values !== null);

const FIRST_TWO = Array.from({ length: FRAMES }, (_, k) => k < 2);

describe('the camera’s hair on the home’s path (D160, D161)', () => {
  it('the app: the second frame sends the water another projection and reflection, then nothing', () => {
    const home = homeFrames();
    for (const uniform of ['projectionMatrix', 'textureMatrix']) {
      const sent = sentToWater(home, uniform);
      expect(sentAt(sent)).toEqual(FIRST_TWO);
      expect(sent[1]).not.toEqual(sent[0]);
    }
  });

  it('the first frame, queued apart for the GL thread, counts: the hair comes with the second frame drawn', () => {
    const home = homeFrames();
    // The first frame went the queued way (D117): told on screen once the GL thread had it.
    expect(
      home.notes.filter((line) => line.startsWith('3D garden: first frame on screen')),
    ).toHaveLength(1);
    expect(sentAt(sentToWater(home, 'projectionMatrix')).slice(0, 2)).toEqual([true, true]);
  });

  it('the garden dries during the session: the frame after the earth’s first sends it another projection, then nothing', () => {
    const home = homeFrames();
    const quiet = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      // Drawn at once (no render loop here): the earth's first frame, then four more.
      home.view.setGround('dry');
      home.view.settle();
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
    expect(sentAt(sent)).toEqual([...Array(FRAMES).fill(false), true, true, false, false, false]);
    expect(sent[FRAMES + 1]).not.toEqual(sent[FRAMES]);
  });

  it('the interface is told the anchors of the frame without the hair, once', () => {
    const home = homeFrames();
    const orbit = home.view.controller.orbit;
    const centre = projectGardenPoint(orbit, MEASURED, SIZE, GARDEN_3D.centreAnchor);
    expect(home.told).toHaveLength(1);
    expect(home.told[0]?.centre).toEqual(centre);
  });

  it('the check’s guard (D164): the first frame held, then the app’s own frames, call for call, the hair included', () => {
    const app = homeFrames();
    const guard = homeFrames(true);
    // Asked once for the held frame, and the context's first frame is never asked again.
    expect(guard.asked).toHaveLength(2);
    expect(guard.asked[0]?.[1]).toEqual(MEASURED);
    // The flushes of expo-gl's queue are left out: how many the test asks for depends on when it
    // settles the held frame, they draw nothing.
    const drawn = (calls: readonly GlCall[]) =>
      plainCalls(calls).filter((call) => !call.startsWith('["flushEXP"'));
    expect(drawn(guard.calls)).toEqual(drawn(app.calls));
    expect(sentAt(sentToWater(guard, 'projectionMatrix'))).toEqual(FIRST_TWO);
    expect(sentAt(sentToWater(guard, 'textureMatrix'))).toEqual(FIRST_TWO);
  });
});
