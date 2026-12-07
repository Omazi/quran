/**
 * One kind of digit in the Arabic of the app: Western (0 to 9), as everywhere else in Arabic
 * (D95: « chiffres latins dans les repères arabes »; the figures are interpolated as such). A
 * sentence that mixed them read « الخطوة 3 من ٥ » on the Mémoriser screens (finitions of the A-to-Z
 * audit, D110). The percent sign stays the Arabic one, « ٪ », as the rest of the app writes it.
 */
import { resources } from '../resources';

// Node's own modules, as the other tests that read the sources (worklets-on-ui-runtime.test.ts).
const { readFileSync, readdirSync, statSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string) => string[];
  statSync: (path: string) => { isDirectory: () => boolean };
}>('fs');
const { join } = jest.requireActual<{ join: (...parts: string[]) => string }>('path');

const ARABIC_INDIC_DIGIT = /[٠-٩]/;

/** The app's sources, tests left out (they may write any digit on purpose). */
function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function walk(value: unknown, path: string, found: Map<string, string>) {
  if (typeof value === 'string') {
    found.set(path, value);
    return;
  }
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      walk(child, path === '' ? key : `${path}.${key}`, found);
    }
  }
}

function arabicStrings(): Map<string, string> {
  const found = new Map<string, string>();
  for (const [namespace, tree] of Object.entries(resources.ar)) {
    const inside = new Map<string, string>();
    walk(tree, '', inside);
    for (const [path, text] of inside) found.set(`${namespace}:${path}`, text);
  }
  return found;
}

describe('the digits of the Arabic texts', () => {
  // D129: the label over the sample verse of « Tu lis l'arabe ? » (« الفاتحة · 1 ») is a label of
  // the interface, not the mushaf: it writes its figure as the rest of the interface. The verse
  // numbers inside the Quran text come from the data layer, never from these files.
  it('writes no Arabic-Indic digit in a sentence or a label of the interface', () => {
    const offenders = [...arabicStrings()]
      .filter(([, text]) => ARABIC_INDIC_DIGIT.test(text))
      .map(([key, text]) => `${key}: ${text}`);
    expect(offenders).toEqual([]);
  });

  // D129: a number or a date formatted for the language would take the language's own digits
  // where its region writes them (an Arabic iPhone): every formatter given a language asks for
  // Western digits, as `-u-nu-latn` or `numberingSystem: 'latn'`.
  it('asks every number and date formatter given a language for Western digits', () => {
    const root = join(expect.getState().testPath ?? '', '..', '..', '..');
    const call = /new Intl\.(NumberFormat|DateTimeFormat)\(([^)]*)\)/g;
    const offenders: string[] = [];
    for (const file of sourceFiles(root)) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(call)) {
        const [whole, , args = ''] = match;
        // No language (the time zone only), or a fixed one read for its parts, not shown.
        if (args.trim() === '' || /^\s*'en-(CA|GB)'/.test(args)) continue;
        // The language through the file's own helper, which adds `-u-nu-latn` (profile/format.ts).
        if (/^\s*locale\(/.test(args) && text.includes('-u-nu-latn')) continue;
        const after = text.slice(match.index ?? 0, (match.index ?? 0) + whole.length + 200);
        if (!/nu-latn|numberingSystem: 'latn'/.test(after)) {
          offenders.push(`${file.slice(root.length + 1)}: ${whole}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('says « الخطوة 3 من 5 » with one kind of digit', () => {
    const memorize = resources.ar.memorize as {
      section: { detail: string };
      pick: { step: string };
    };
    expect(memorize.section.detail.replace('{{n}}', '3')).toMatch(/الخطوة\u00a03\u00a0من\u00a05$/u);
    expect(memorize.pick.step).toContain('من\u00a05');
  });
});
