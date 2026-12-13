/**
 * La ligne du sol que le contrôle écrit à chaque photo d'un écran à jardin (D153, allégée par
 * D155). Plus de redessin ni de relecture de l'écran (la sonde abîmait les photos) : ce que la
 * scène tient du sol, les images dessinées, les erreurs du GL (en attente, et après chaque étape
 * des premières images), la façon dont l'image est composée (la variante de l'essai). La photo,
 * elle, dit si le sol est à l'écran.
 */
import {
  glStepsField,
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
    sinceMs: 31_400,
    lastWaitMs: 2712,
    programs: { water: true, earth: false },
    drawCalls: 41,
    variant: 'normal',
    glErrors: [],
    glSteps: { watched: 3, errors: [] },
    shaderErrors: [],
    variantErrors: [],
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

describe('glStepsField', () => {
  it('« - » tant qu’aucune image n’a été suivie, « none » quand elles l’ont été sans erreur', () => {
    expect(glStepsField(null)).toBe('-');
    expect(glStepsField({ watched: 0, errors: [] })).toBe('-');
    expect(glStepsField({ watched: 3, errors: [] })).toBe('none');
  });

  it('nomme l’image et l’étape qui lève chaque erreur', () => {
    expect(
      glStepsField({
        watched: 3,
        errors: [
          { context: 1, frame: 1, step: 'before', codes: [1282] },
          { context: 1, frame: 2, step: 'present', codes: [1282, 1286] },
          { context: 2, frame: 1, step: 'garden', codes: [1281] },
        ],
      }),
    ).toBe('1.before:1282,2.present:1282+1286,c2.1.garden:1281');
  });
});

describe('groundDiagnosisLine', () => {
  it('une seule ligne : le verdict, la variante, puis tout ce qui permet de lire la photo', () => {
    expect(groundDiagnosisLine(diagnosis())).toBe(
      'ground in-scene variant=normal expected=lake scene=lake in-scene=yes visible=yes' +
        ' water=yes earth=no shown=1.00 opacity=1.00 frames=12 since=31.4s last-frame=2712ms' +
        ' programs=water:yes,earth:no calls=41 gl=- gl-steps=none shader=- three=-',
    );
  });

  it('ne parle plus de sonde ni de lecture de l’écran', () => {
    const line = groundDiagnosisLine(diagnosis());
    for (const gone of ['probe', 'screen=', 'unclipped']) expect(line).not.toContain(gone);
  });

  it('donne les erreurs du GL, des shaders, de three.js et de la variante, courtes et simples', () => {
    const line = groundDiagnosisLine(
      diagnosis({
        glErrors: [1282, 1285],
        glSteps: { watched: 3, errors: [{ context: 1, frame: 1, step: 'sky', codes: [1282] }] },
        shaderErrors: ['ERROR: 0:12: `uSpread` : précision\nnot supported'],
        variantErrors: ['canvas refused'],
      }),
      { three: ['THREE.WebGLRenderer: Context Lost.'] },
    );
    expect(line).toContain(' gl=1282,1285 gl-steps=1.sky:1282 ');
    expect(line).toContain(' shader="ERROR: 0:12: uSpread : pr?cision not supported" ');
    expect(line).toContain(' variant-error="canvas refused"');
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
    expect(
      groundDiagnosisLine(
        diagnosis({
          scene: null,
          sinceMs: null,
          lastWaitMs: null,
          programs: null,
          drawCalls: null,
          variant: null,
          glSteps: null,
        }),
      ),
    ).toBe(
      'ground no-gl variant=- expected=lake scene=- frames=12 since=- last-frame=-' +
        ' programs=- calls=- gl=- gl-steps=- shader=- three=-',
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
