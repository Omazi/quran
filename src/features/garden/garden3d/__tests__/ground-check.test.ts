/**
 * Les yeux du contrôle sur le sol du jardin (D153) : au moment de chaque photo d'un écran à jardin,
 * une ligne dit le sol attendu, ce que la scène en tient, et s'il est dans l'image que l'écran
 * montre. Ici, la partie pure : ce que disent les pixels lus, et la ligne écrite.
 */
import {
  groundCoverage,
  groundDiagnosisLine,
  groundVerdictOf,
  type GroundDiagnosis,
  type GroundFrames,
} from '../ground-check';

/** Une image RGBA de `width` × `height`, dont chaque pixel a l'alpha que donne `alphaAt`. */
function picture(width: number, height: number, alphaAt: (x: number, y: number) => number) {
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) pixels[(y * width + x) * 4 + 3] = alphaAt(x, y);
  }
  return pixels;
}

const W = 4;
const H = 8;
// L'île au milieu (lignes 3 et 4), le sol sur la moitié basse (lignes 0 à 3 : la lecture GL part
// du bas), le ciel en haut.
const island = (_x: number, y: number) => (y === 3 || y === 4 ? 255 : 0);
const islandOnGround = (x: number, y: number) => (y <= 3 ? 255 : island(x, y));

function frames(screen: Uint8Array | null): GroundFrames {
  return {
    width: W,
    height: H,
    screen,
    withGround: picture(W, H, islandOnGround),
    withoutGround: picture(W, H, island),
  };
}

const SEEN_SCENE = {
  kind: 'lake',
  isInScene: true,
  isGroupVisible: true,
  isWaterVisible: true,
  isEarthVisible: false,
  waterShown: 1,
  earthOpacity: 1,
} as const;

function diagnosis(change: Partial<GroundDiagnosis> = {}): GroundDiagnosis {
  return {
    expected: 'lake',
    scene: SEEN_SCENE,
    framesWithGround: 12,
    sinceMs: 31_400,
    lastWaitMs: 2712,
    programs: { water: true, earth: false },
    drawCalls: 41,
    coverage: { groundPoints: 12, onScreen: 1 },
    probeError: null,
    glErrors: [],
    shaderErrors: [],
    ...change,
  };
}

describe('groundCoverage', () => {
  it('trouve les points que seul le sol couvre, et la part d’entre eux que l’écran montre', () => {
    expect(groundCoverage(frames(picture(W, H, islandOnGround)))).toEqual({
      groundPoints: 12,
      onScreen: 1,
    });
  });

  it('dit 0 quand l’écran montre l’île sans son sol', () => {
    expect(groundCoverage(frames(picture(W, H, island)))).toEqual({
      groundPoints: 12,
      onScreen: 0,
    });
  });

  it('ne compte pas un voile léger (un nuage du ciel) pour du sol', () => {
    const veiled = picture(W, H, (x, y) => (y <= 3 ? 90 : island(x, y)));
    expect(groundCoverage(frames(veiled)).onScreen).toBe(0);
  });

  it('ne sait rien de l’écran quand il n’a pas pu être lu', () => {
    expect(groundCoverage(frames(null))).toEqual({ groundPoints: 12, onScreen: null });
  });

  it('compte aussi le sol dessiné sans que le plan proche de la caméra le coupe', () => {
    const coverage = groundCoverage({
      ...frames(picture(W, H, island)),
      unclipped: picture(W, H, islandOnGround),
    });
    expect(coverage).toEqual({ groundPoints: 12, onScreen: 0, unclippedPoints: 12 });
  });

  it('refuse des images qui n’ont pas la taille dite', () => {
    expect(() => groundCoverage({ ...frames(null), withGround: new Uint8Array(3) })).toThrow(
      RangeError,
    );
  });
});

describe('groundVerdictOf', () => {
  it('« seen » : le sol est dans l’image que l’écran montre', () => {
    expect(groundVerdictOf(diagnosis())).toBe('seen');
  });

  it('« missing-on-screen » : la scène le tient, le GL le dessine, l’écran ne le montre pas', () => {
    expect(groundVerdictOf(diagnosis({ coverage: { groundPoints: 12, onScreen: 0.1 } }))).toBe(
      'missing-on-screen',
    );
  });

  it('« not-drawn » : la scène le tient, mais le GL ne le dessine même pas quand on le lui demande', () => {
    expect(groundVerdictOf(diagnosis({ coverage: { groundPoints: 0, onScreen: 0 } }))).toBe(
      'not-drawn',
    );
  });

  it('« clipped » : le GL ne le dessine que si aucun triangle ne croise le plan proche de la caméra', () => {
    expect(
      groundVerdictOf(
        diagnosis({ coverage: { groundPoints: 0, onScreen: 0, unclippedPoints: 9 } }),
      ),
    ).toBe('clipped');
  });

  it('« not-in-scene » : le sol attendu n’est pas celui de la scène, ou il y est caché', () => {
    expect(groundVerdictOf(diagnosis({ scene: { ...SEEN_SCENE, kind: 'bare' } }))).toBe(
      'not-in-scene',
    );
    expect(groundVerdictOf(diagnosis({ scene: { ...SEEN_SCENE, isGroupVisible: false } }))).toBe(
      'not-in-scene',
    );
    expect(groundVerdictOf(diagnosis({ scene: { ...SEEN_SCENE, isInScene: false } }))).toBe(
      'not-in-scene',
    );
    expect(groundVerdictOf(diagnosis({ scene: null }))).toBe('not-in-scene');
  });

  it('« drawn-unread » : dessiné, mais l’écran n’a pas pu être lu ; « unknown » sans mesure', () => {
    expect(groundVerdictOf(diagnosis({ coverage: { groundPoints: 12, onScreen: null } }))).toBe(
      'drawn-unread',
    );
    expect(groundVerdictOf(diagnosis({ coverage: null, probeError: 'no GL' }))).toBe('unknown');
  });

  it('« none » : un jardin qui n’a pas de sol à montrer (celui d’un proche)', () => {
    expect(groundVerdictOf(diagnosis({ expected: 'none', scene: null, coverage: null }))).toBe(
      'none',
    );
  });
});

describe('groundDiagnosisLine', () => {
  it('écrit une seule ligne, le verdict d’abord, puis tout ce qui permet de le comprendre', () => {
    const line = groundDiagnosisLine(diagnosis({ coverage: { groundPoints: 12, onScreen: 0 } }));
    expect(line).toBe(
      'ground missing-on-screen expected=lake scene=lake in-scene=yes visible=yes water=yes earth=no' +
        ' shown=1.00 opacity=1.00 frames=12 since=31.4s last-frame=2712ms' +
        ' programs=water:yes,earth:no calls=41 probe=12pts screen=0% probe-error=- gl=- shader=- three=-',
    );
  });

  it('écrit le sol dessiné sans le plan proche quand il a été mesuré', () => {
    const line = groundDiagnosisLine(
      diagnosis({ coverage: { groundPoints: 0, onScreen: 0, unclippedPoints: 640 } }),
    );
    expect(line).toContain(' probe=0pts unclipped=640pts screen=0% ');
  });

  it('donne les erreurs du GL, des shaders et de three.js, courtes, en caractères simples', () => {
    const line = groundDiagnosisLine(
      diagnosis({
        glErrors: [1282, 1285],
        shaderErrors: ['ERROR: 0:12: `uSpread` : précision\nnot supported'],
      }),
      { three: ['THREE.WebGLRenderer: Context Lost.'] },
    );
    expect(line).toContain(' gl=1282,1285 ');
    expect(line).toContain(' shader="ERROR: 0:12: uSpread : pr?cision not supported" ');
    expect(line.endsWith(' three="THREE.WebGLRenderer: Context Lost."')).toBe(true);
    expect(line).not.toContain('\n');
    expect(line).not.toContain('`');
  });

  it('coupe un message trop long et n’en garde que quelques-uns', () => {
    const long = 'x'.repeat(400);
    const line = groundDiagnosisLine(
      diagnosis({ shaderErrors: [long, long, long, long, long, long] }),
    );
    const shader = /shader=("[^"]*"(?: \| "[^"]*")*)/.exec(line)?.[1] ?? '';
    expect(shader.split(' | ')).toHaveLength(4);
    expect(shader.length).toBeLessThan(4 * 170);
  });

  it('dit ce qui n’a pas pu être mesuré au lieu de l’inventer', () => {
    const line = groundDiagnosisLine(
      diagnosis({
        scene: null,
        sinceMs: null,
        lastWaitMs: null,
        programs: null,
        drawCalls: null,
        coverage: null,
        probeError: 'readPixels refused',
      }),
    );
    expect(line).toBe(
      'ground not-in-scene expected=lake scene=- frames=12 since=- last-frame=-' +
        ' programs=- calls=- probe=- screen=- probe-error="readPixels refused" gl=- shader=- three=-',
    );
  });
});
