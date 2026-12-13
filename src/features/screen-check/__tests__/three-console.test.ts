/**
 * Ce que three.js dit dans sa console (une erreur de shader, un contexte perdu, une extension qui
 * manque) est gardé pour la ligne du sol que le contrôle écrit à chaque photo (D153), et passe
 * toujours à la console.
 */
import { createThreeConsoleWatch } from '../three-console';

describe('createThreeConsoleWatch', () => {
  it('garde les avertissements et les erreurs de three.js, et les passe à la console', () => {
    const forwarded: unknown[][] = [];
    const watch = createThreeConsoleWatch((...given) => forwarded.push(given));
    watch.handle('warn', 'THREE.WebGLRenderer: EXT_float_blend extension not supported.');
    watch.handle('error', 'THREE.WebGLProgram: Shader Error', 1282, { name: 'LakeWater' });
    watch.handle('log', 'THREE.WebGLRenderer: Context Restored.');
    expect(watch.messages()).toEqual([
      'warn: THREE.WebGLRenderer: EXT_float_blend extension not supported.',
      'error: THREE.WebGLProgram: Shader Error 1282 [object]',
    ]);
    expect(forwarded).toHaveLength(3);
    expect(forwarded[1]).toEqual([
      'error',
      'THREE.WebGLProgram: Shader Error',
      1282,
      { name: 'LakeWater' },
    ]);
  });

  it('ne garde que les derniers messages', () => {
    const watch = createThreeConsoleWatch(() => undefined, 2);
    watch.handle('warn', 'one');
    watch.handle('warn', 'two');
    watch.handle('warn', 'three');
    expect(watch.messages()).toEqual(['warn: two', 'warn: three']);
  });
});
