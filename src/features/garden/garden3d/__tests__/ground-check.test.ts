/**
 * La ligne du sol que le contrôle écrit à chaque photo d'un écran à jardin (D153, allégée par
 * D155, puis par D164). Plus de redessin ni de relecture de l'écran (la sonde abîmait les photos) :
 * le sol attendu, ce que la scène en tient, les images dessinées avec lui, les erreurs du GL, des
 * shaders et de three.js. La photo, elle, dit si le sol est à l'écran.
 */
import {
  groundDiagnosisLine,
  groundVerdictOf,
  pendingGlErrors,
  type GroundDiagnosis,
} from '../ground-check';

const SCENE = {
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
    scene: SCENE,
    framesWithGround: 12,
    glErrors: [],
    shaderErrors: [],
    ...change,
  };
}

describe('groundVerdictOf', () => {
  it('« in-scene » : la scène tient le sol attendu, visible ; la photo dit s’il est à l’écran', () => {
    expect(groundVerdictOf(diagnosis())).toBe('in-scene');
  });

  it('« not-in-scene » : un autre sol, ou caché, ou pas dans la scène', () => {
    expect(groundVerdictOf(diagnosis({ scene: { ...SCENE, kind: 'bare' } }))).toBe('not-in-scene');
    expect(groundVerdictOf(diagnosis({ scene: { ...SCENE, isGroupVisible: false } }))).toBe(
      'not-in-scene',
    );
    expect(groundVerdictOf(diagnosis({ scene: { ...SCENE, isInScene: false } }))).toBe(
      'not-in-scene',
    );
    expect(
      groundVerdictOf(
        diagnosis({ scene: { ...SCENE, isWaterVisible: false, isEarthVisible: false } }),
      ),
    ).toBe('not-in-scene');
  });

  it('« no-gl » : pas encore de contexte GL (l’image fixe est à l’écran)', () => {
    expect(groundVerdictOf(diagnosis({ scene: null }))).toBe('no-gl');
  });

  it('« none » : un jardin sans sol (celui d’un proche)', () => {
    expect(groundVerdictOf(diagnosis({ expected: 'none', scene: null }))).toBe('none');
  });
});

describe('groundDiagnosisLine', () => {
  it('une seule ligne : le verdict, le sol attendu, ce que la scène en tient, les images, les erreurs', () => {
    expect(groundDiagnosisLine(diagnosis())).toBe(
      'ground in-scene expected=lake scene=lake in-scene=yes visible=yes' +
        ' water=yes earth=no shown=1.00 opacity=1.00 frames=12 gl=- shader=- three=-',
    );
  });

  it('ne parle plus de sonde, de lecture de l’écran, ni des champs des essais retirés (D164)', () => {
    const line = groundDiagnosisLine(diagnosis());
    for (const gone of [
      'probe',
      'screen=',
      'unclipped',
      'variant',
      'since=',
      'last-frame=',
      'programs=',
      'calls=',
      'gl-steps=',
    ]) {
      expect(line).not.toContain(gone);
    }
  });

  it('donne les erreurs du GL, des shaders et de three.js, courtes et simples', () => {
    const line = groundDiagnosisLine(
      diagnosis({
        glErrors: [1282, 1285],
        shaderErrors: ['ERROR: 0:12: `uSpread` : précision\nnot supported'],
      }),
      { three: ['THREE.WebGLRenderer: Context Lost.'] },
    );
    expect(line).toContain(' gl=1282,1285 ');
    expect(line).toContain(' shader="ERROR: 0:12: uSpread : pr?cision not supported" ');
    expect(line).toContain(' three="THREE.WebGLRenderer: Context Lost."');
    expect(line).not.toContain('\n');
    expect(line).not.toContain('`');
  });

  it('écrit « gl=? » quand les erreurs n’ont pas pu être lues', () => {
    expect(groundDiagnosisLine(diagnosis({ glErrors: null }))).toContain(' gl=? ');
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
    expect(groundDiagnosisLine(diagnosis({ scene: null }))).toBe(
      'ground no-gl expected=lake scene=- frames=12 gl=- shader=- three=-',
    );
  });
});

describe('pendingGlErrors', () => {
  it('lit toutes les erreurs en attente, une à une, et s’arrête à NO_ERROR', () => {
    const pending = [1282, 1286];
    const gl = { NO_ERROR: 0 as const, getError: () => pending.shift() ?? 0 };
    expect(pendingGlErrors(gl)).toEqual([1282, 1286]);
    expect(pendingGlErrors(gl)).toEqual([]);
  });

  it('ne lit jamais plus de huit erreurs : un contexte perdu en répond une sans fin', () => {
    const gl = { NO_ERROR: 0 as const, getError: () => 37442 };
    expect(pendingGlErrors(gl)).toHaveLength(8);
  });
});
