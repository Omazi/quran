/**
 * The worklets of the design system as the UI runtime of a device runs them (D71).
 *
 * The iOS check's crash hunt died (SIGABRT, main thread, a JavaScript error thrown inside a frame
 * on the UI runtime) on the first flick that dragged the introduction past its first page: the
 * rubber band read `PROJECTED_PAGING` in a default parameter. The Worklets plugin unpacks a
 * worklet's captured values at the top of its body, after its parameters: on the UI runtime the
 * default value read a name that did not exist yet. Under Jest the worklet is the original closure,
 * so the same call worked: these tests run the worklets rebuilt from their code, as the device does
 * (`test-support/ui-runtime.ts`).
 */
import { PROJECTED_PAGING, projectedDragPosition, rubberBand } from '../components/swipe-paging';
import { onUiRuntime } from '../test-support/ui-runtime';

// The project compiles without Node's type definitions: the functions needed are typed here.
const { readFileSync, readdirSync, statSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string) => string[];
  statSync: (path: string) => { isDirectory: () => boolean };
}>('node:fs');
const { join, resolve } = jest.requireActual<{
  join: (...segments: string[]) => string;
  resolve: (...segments: string[]) => string;
}>('node:path');

describe('the pager’s arithmetic on the UI runtime (D71)', () => {
  it('pulls the rubber band past the first and the last page', () => {
    const band = onUiRuntime(rubberBand);
    expect(band(100, 844)).toBeCloseTo(rubberBand(100, 844), 10);
    expect(band(100, 844, 0.3)).toBeCloseTo(rubberBand(100, 844, 0.3), 10);
    expect(band(100, 844)).toBeCloseTo(
      (100 * 844 * PROJECTED_PAGING.rubberCoefficient) /
        (844 + PROJECTED_PAGING.rubberCoefficient * 100),
      10,
    );
  });

  it('follows a finger dragged past the first page, as the crash hunt’s flick did', () => {
    const drag = onUiRuntime(projectedDragPosition);
    const before = { start: 0.02, forwards: -464, length: 844, pageCount: 11 };
    const after = { start: 10, forwards: 464, length: 844, pageCount: 11 };
    expect(drag(before)).toBeLessThan(0);
    expect(drag(before)).toBeCloseTo(projectedDragPosition(before), 10);
    expect(drag(after)).toBeGreaterThan(10);
  });
});

describe('the UI runtime of the tests', () => {
  it('throws, as the device does, when a worklet calls a function that is not a worklet', () => {
    const notAWorklet = (value: number) => value * 2;
    const worklet = (value: number) => {
      'worklet';
      return notAWorklet(value);
    };
    expect(worklet(2)).toBe(4);
    expect(() => onUiRuntime(worklet)(2)).toThrow(/Remote Function/);
  });

  it('keeps a shared value shared and copies what else the worklet captured', () => {
    const shared = { _isReanimatedSharedValue: true, value: 1 };
    const settings = { gain: 3 };
    const worklet = () => {
      'worklet';
      shared.value = settings.gain;
      return shared.value;
    };
    expect(onUiRuntime(worklet)()).toBe(3);
    expect(shared.value).toBe(3);
  });
});

/** Every source file of the app, tests apart. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith('.d.ts') ? [path] : [];
  });
}

describe('no worklet reads a captured name in a default parameter (D71)', () => {
  it('finds none in the app', () => {
    const ts = jest.requireActual<typeof import('typescript')>('typescript');
    const root = resolve(expect.getState().testPath ?? '', '../../..');
    const found: string[] = [];
    for (const file of sourceFiles(root)) {
      const text = readFileSync(file, 'utf8');
      if (!text.includes("'worklet'")) continue;
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
      const visit = (node: import('typescript').Node) => {
        const body = (node as { body?: import('typescript').Node }).body;
        const first = body !== undefined && ts.isBlock(body) ? body.statements[0] : undefined;
        const isWorklet =
          ts.isFunctionLike(node) &&
          first !== undefined &&
          ts.isExpressionStatement(first) &&
          ts.isStringLiteral(first.expression) &&
          first.expression.text === 'worklet';
        if (isWorklet) {
          const params = new Set<string>();
          const names = (name: import('typescript').BindingName) => {
            if (ts.isIdentifier(name)) params.add(name.text);
            else name.elements.forEach((e) => !ts.isOmittedExpression(e) && names(e.name));
          };
          node.parameters.forEach((p) => names(p.name));
          const inits: import('typescript').Expression[] = [];
          const collect = (n: import('typescript').Node) => {
            const init = (n as { initializer?: import('typescript').Expression }).initializer;
            if (init !== undefined) inits.push(init);
            ts.forEachChild(n, collect);
          };
          node.parameters.forEach(collect);
          for (const init of inits) {
            const free: string[] = [];
            const ids = (n: import('typescript').Node) => {
              const isMember = ts.isPropertyAccessExpression(n.parent) && n.parent.name === n;
              if (ts.isIdentifier(n) && !isMember && !params.has(n.text)) free.push(n.text);
              ts.forEachChild(n, ids);
            };
            ids(init);
            const captured = free.filter((name) => !['undefined', 'Math', 'Number'].includes(name));
            if (captured.length > 0) {
              const line = source.getLineAndCharacterOfPosition(init.getStart()).line + 1;
              found.push(`${file.slice(root.length + 1)}:${line} ${captured.join(', ')}`);
            }
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    expect(found).toEqual([]);
  });
});
