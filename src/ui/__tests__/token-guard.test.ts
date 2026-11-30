/**
 * The token guard (D74; design-system skill › Enforcement: freeze the current violations, then let
 * the baseline only shrink). A colour or a corner radius written as a value in `src/ui` or
 * `src/features`, outside the token files, is refused, unless its file is in the baseline with at
 * least that many. The baseline must match exactly: a file that loses a value must lower its count,
 * so the list can only go down. To rewrite it after a migration:
 * `UPDATE_TOKEN_BASELINE=1 npx jest src/ui/__tests__/token-guard.test.ts`.
 */
import {
  decorColors,
  deprecatedColorAliases,
  RADII,
  radius,
  textStyles,
  designTextStyleNames,
} from '../tokens';

const { readFileSync, readdirSync, statSync, writeFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string) => string[];
  statSync: (path: string) => { isDirectory: () => boolean };
  writeFileSync: (path: string, data: string) => void;
}>('node:fs');
const { resolve, relative } = jest.requireActual<{
  resolve: (...segments: string[]) => string;
  relative: (from: string, to: string) => string;
}>('node:path');

const ROOT = resolve(expect.getState().testPath ?? '', '../../../..');
const BASELINE_PATH = resolve(ROOT, 'src/ui/__tests__/token-guard-baseline.json');
const SCANNED = ['src/ui', 'src/features'];

/** The token files: the one place values are written. */
const TOKEN_FILES: ReadonlySet<string> = new Set([
  'src/ui/tokens.ts',
  'src/ui/sky-tokens.ts',
  'src/ui/listening-tokens.ts',
]);

/** A colour written as a value: #RGB to #RRGGBBAA, rgb() or rgba(). */
const COLOR_VALUE = /#[0-9A-Fa-f]{3,8}\b|\brgba?\(/g;
/** A corner radius given a number directly (`borderRadius: 3`, `cornerRadius: 14`). */
const RADIUS_VALUE = /\b\w*[Rr]adius\w*\??\s*:\s*-?\d/g;

interface Counts {
  colors: number;
  radii: number;
}

/** The code without its comments, so that a colour named in a comment is not counted. */
function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = resolve(directory, name);
    if (statSync(path).isDirectory()) {
      return name === '__tests__' || name === 'test-support' ? [] : sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function scan(): Record<string, Counts> {
  const found: Record<string, Counts> = {};
  for (const directory of SCANNED) {
    for (const path of sourceFiles(resolve(ROOT, directory))) {
      const file = relative(ROOT, path).split('\\').join('/');
      if (TOKEN_FILES.has(file)) continue;
      const code = withoutComments(readFileSync(path, 'utf8'));
      const counts = {
        colors: code.match(COLOR_VALUE)?.length ?? 0,
        radii: code.match(RADIUS_VALUE)?.length ?? 0,
      };
      if (counts.colors > 0 || counts.radii > 0) found[file] = counts;
    }
  }
  return Object.fromEntries(Object.entries(found).sort(([a], [b]) => a.localeCompare(b)));
}

/** The radii written in the token files that are not one of the four. */
function tokenRadiiOutsideTheFour(): string[] {
  const four = new Set<number>(RADII);
  return [...TOKEN_FILES].flatMap((file) => {
    const code = withoutComments(readFileSync(resolve(ROOT, file), 'utf8'));
    return [...code.matchAll(/\b(\w*[Rr]adius\w*)\s*:\s*(\d+(?:\.\d+)?)\b/g)]
      .filter((match) => !four.has(Number(match[2])))
      .map((match) => `${file} ${match[1]}: ${match[2]}`);
  });
}

interface Baseline {
  files: Record<string, Counts>;
  tokenRadiiOutsideTheFour: string[];
  deprecatedColorAliases: number;
  decorColors: number;
  deprecatedTextStyles: number;
}

function current(): Baseline {
  return {
    files: scan(),
    tokenRadiiOutsideTheFour: tokenRadiiOutsideTheFour(),
    deprecatedColorAliases: Object.keys(deprecatedColorAliases).length,
    decorColors: Object.keys(decorColors).length,
    deprecatedTextStyles: Object.keys(textStyles).length - designTextStyleNames.length,
  };
}

if (process.env.UPDATE_TOKEN_BASELINE === '1') {
  writeFileSync(BASELINE_PATH, `${JSON.stringify(current(), null, 2)}\n`);
}

const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Baseline;
const now = current();

describe('the token guard', () => {
  it('refuses a colour or a radius written as a value in a file outside the baseline', () => {
    const newcomers = Object.keys(now.files).filter((file) => baseline.files[file] === undefined);
    expect(newcomers).toEqual([]);
  });

  it('refuses more values than the baseline allows in a file, and asks to lower it when there are fewer', () => {
    const drift = Object.entries(baseline.files)
      .map(([file, allowed]) => ({
        file,
        allowed,
        found: now.files[file] ?? { colors: 0, radii: 0 },
      }))
      .filter(
        ({ allowed, found }) => allowed.colors !== found.colors || allowed.radii !== found.radii,
      )
      .map(
        ({ file, allowed, found }) =>
          `${file}: ${found.colors} colours (baseline ${allowed.colors}), ${found.radii} radii (baseline ${allowed.radii})`,
      );
    expect(drift).toEqual([]);
  });

  it('keeps the radii of the token files to the four, apart from the listed exceptions', () => {
    expect(now.tokenRadiiOutsideTheFour).toEqual(baseline.tokenRadiiOutsideTheFour);
  });

  it('only lets the deprecated names and the decor values go down', () => {
    expect(now.deprecatedColorAliases).toBe(baseline.deprecatedColorAliases);
    expect(now.decorColors).toBe(baseline.decorColors);
    expect(now.deprecatedTextStyles).toBe(baseline.deprecatedTextStyles);
  });

  it('gives every old radius name one of the four values', () => {
    for (const value of Object.values(radius)) expect(RADII).toContain(value);
  });

  it('catches a colour and a radius written in a file (the scanner itself)', () => {
    const sample = withoutComments(
      "const a = { color: '#1F5C45', borderRadius: 14 }; // '#FFFFFF'\n/* rgba(0, 0, 0, 1) */",
    );
    expect(sample.match(COLOR_VALUE)).toHaveLength(1);
    expect(sample.match(RADIUS_VALUE)).toHaveLength(1);
  });
});
