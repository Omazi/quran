/**
 * The app's own 3D garden code (src/features/garden/garden3d), turned into browser modules for the
 * picture renderers (render.py, home.py, shimmer.py): the pictures of a level are drawn by the
 * scene the app draws, so that the picture fallback is the 3D garden at rest. Starting from the
 * modules the pages import, every module they import is transpiled in turn (typescript's
 * transpileModule only strips the types; `@/` is the app's src folder).
 *
 *   node tools/garden-3d/lib/app-modules.mjs <output folder>
 *
 * The scene is the app's, whole: the growth of the next element too. A still picture grows
 * nothing, but the scene asks the growth where a garden's first water lies, to darken the earth
 * the water wets (D111). Until D116 the still pictures were given a stand-in for the growth, which
 * D111 outgrew: `render.py` could no longer load.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = join(ROOT, 'src');
const GARDEN3D = join(SRC, 'features', 'garden', 'garden3d');
const ENTRIES = [
  'glb',
  'garden-model',
  'garden-three',
  'camera-rig',
  'config',
  'garden-renderer',
  'dead-three',
  // The sky of an hour, for a picture of the living garden (render-scene.js `living`).
  '../sky/sky-state',
];
function sourceOf(fromDir, specifier) {
  const base = specifier.startsWith('@/')
    ? join(SRC, specifier.slice(2))
    : join(fromDir, specifier);
  for (const candidate of [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`app-modules: cannot find ${specifier} from ${relative(ROOT, fromDir)}`);
}

/** What the pictures of the home garden need besides (home-scene.js), and the flat bed (D165). */
const HOME_ENTRIES = ['stage-frame', 'first-water', 'earth-plan', 'still-bed-drawing'];

export function writeAppModules(output) {
  const ts = createRequire(import.meta.url)(join(ROOT, 'node_modules', 'typescript'));
  const done = new Set();
  const outPath = (file) => join(output, relative(SRC, file).replace(/\.tsx?$/, '.js'));
  const visit = (file) => {
    if (done.has(file)) return;
    done.add(file);
    const target = outPath(file);
    mkdirSync(dirname(target), { recursive: true });
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    const js = outputText.replace(/from '((?:\.\.?|@)\/[^']+)'/g, (_m, specifier) => {
      const dependency = sourceOf(dirname(file), specifier);
      visit(dependency);
      let path = relative(dirname(target), outPath(dependency)).split('\\').join('/');
      if (!path.startsWith('.')) path = `./${path}`;
      return `from '${path}'`;
    });
    writeFileSync(target, js);
  };
  for (const name of [...ENTRIES, ...HOME_ENTRIES]) {
    visit(join(GARDEN3D, `${name}.ts`));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeAppModules(process.argv[2]);
}
