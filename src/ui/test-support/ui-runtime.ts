/**
 * TESTS ONLY. Runs the app's worklets in Jest the way the UI runtime of a device runs them (D71).
 *
 * Under Jest, Reanimated and Worklets run their web implementation: a worklet is an ordinary
 * JavaScript closure on the JavaScript thread, so it can call anything it can see. On a device it
 * is rebuilt on the UI runtime from its code (`__initData.code`) and its captured values
 * (`__closure`): a captured worklet is rebuilt too, a shared value stays shared, a plain object is
 * copied, and a captured function that is not a worklet becomes a remote function, which throws
 * when the UI runtime calls it ("Tried to synchronously call a Remote Function"). In a release
 * build, an error thrown inside a frame aborts the app (worklets' `WorkletRuntime::invoke` only
 * catches it in debug builds).
 *
 * `reanimatedOnUiRuntime()` gives a Reanimated module whose hooks hand Reanimated such rebuilt
 * worklets: a worklet that would throw on the device throws here, with its message.
 */

const REMOTE = Symbol('remote function');

type AnyFunction = ((...args: unknown[]) => unknown) & {
  __workletHash?: number;
  __closure?: unknown;
  __initData?: { code: string; location?: string };
  [REMOTE]?: AnyFunction;
};

/** The functions of the libraries themselves, kept as they are (they run on the UI runtime too). */
const libraryFunctions = new Set<unknown>();

function addLibrary(module: Record<string, unknown>): void {
  for (const value of Object.values(module)) {
    if (typeof value === 'function') libraryFunctions.add(value);
    if (typeof value === 'object' && value !== null) {
      for (const inner of Object.values(value)) {
        if (typeof inner === 'function') libraryFunctions.add(inner);
      }
    }
  }
}

/** A function of the JavaScript runtime as the UI runtime sees it: it may be sent back, not called. */
function remoteFunction(original: AnyFunction, where: string): AnyFunction {
  const name = `${original.name || 'anonymous'}" (${where})`;
  const remote = (() => {
    throw new Error(
      `[Worklets] Tried to synchronously call a Remote Function. Called "${name} on the UI Runtime.`,
    );
  }) as AnyFunction;
  remote[REMOTE] = original;
  return remote;
}

/** What a remote function stands for, for the calls that send it back to the JavaScript runtime. */
export function unwrapRemote<T>(value: T): T {
  if (typeof value === 'function' && (value as AnyFunction)[REMOTE] !== undefined) {
    return (value as AnyFunction)[REMOTE] as T;
  }
  return value;
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

/** The worklet's name as its code gives it, and where it comes from. */
function workletName(fn: AnyFunction): string {
  const name = /function\s+([\w$]+)/.exec(fn.__initData?.code ?? '')?.[1] ?? 'worklet';
  const file = fn.__initData?.location?.split('/src/')[1] ?? '';
  return `${name} in ${file}, closure`;
}

const rebuilt = new WeakMap<AnyFunction, AnyFunction>();

/** A value captured by a worklet, as it arrives on the UI runtime. */
function toUiRuntime(value: unknown, where: string): unknown {
  if (typeof value === 'function') {
    const fn = value as AnyFunction;
    if (libraryFunctions.has(fn)) return fn;
    if (fn[REMOTE] !== undefined) return fn;
    if (fn.__workletHash === undefined || fn.__initData === undefined)
      return remoteFunction(fn, where);
    if (fn.__initData.location?.includes('node_modules') === true) return fn;
    return onUiRuntime(fn);
  }
  if (typeof value !== 'object' || value === null) return value;
  if ((value as { _isReanimatedSharedValue?: boolean })._isReanimatedSharedValue === true) {
    return value;
  }
  if (Array.isArray(value))
    return value.map((inner, index) => toUiRuntime(inner, `${where}[${index}]`));
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, inner]) => [
      key,
      toUiRuntime(inner, `${where}.${key}`),
    ]),
  );
}

/**
 * The worklet as the UI runtime runs it: rebuilt from its code with its captured values as they
 * arrive there. Keeps the worklet's own marks (hash, closure), which Reanimated reads for its
 * dependencies. Not a worklet: returned as it is.
 */
export function onUiRuntime<T>(worklet: T): T {
  const fn = worklet as unknown as AnyFunction;
  if (typeof fn !== 'function' || fn.__workletHash === undefined || fn.__initData === undefined) {
    return worklet;
  }
  const known = rebuilt.get(fn);
  if (known !== undefined) return known as unknown as T;
  const self: { __closure?: unknown } = {};
  // The worklet's code, evaluated alone, as the UI runtime does (it sees only its closure).
  const code = (0, eval)(fn.__initData.code) as AnyFunction;
  const ui = function (this: unknown, ...args: unknown[]) {
    if (self.__closure === undefined)
      self.__closure = toUiRuntime(fn.__closure ?? [], workletName(fn));
    return code.apply(self, args);
  } as AnyFunction;
  rebuilt.set(fn, ui);
  ui.__workletHash = fn.__workletHash;
  ui.__closure = fn.__closure;
  ui.__initData = fn.__initData;
  return ui as unknown as T;
}

/** A Reanimated module whose hooks and animations run their worklets as the UI runtime does. */
export function reanimatedOnUiRuntime(): Record<string, unknown> {
  const actual = jest.requireActual<Record<string, unknown>>('react-native-reanimated');
  const worklets = jest.requireActual<Record<string, unknown>>('react-native-worklets');
  addLibrary(actual);
  addLibrary(worklets);
  type Hook = (...args: unknown[]) => unknown;
  const hook = (name: string, positions: readonly number[]) => {
    const original = actual[name] as Hook;
    return (...args: unknown[]) =>
      original(...args.map((arg, index) => (positions.includes(index) ? onUiRuntime(arg) : arg)));
  };
  const module = {
    __esModule: true,
    ...actual,
    default: actual.default,
    useFrameCallback: hook('useFrameCallback', [0]),
    useAnimatedStyle: hook('useAnimatedStyle', [0]),
    useAnimatedProps: hook('useAnimatedProps', [0]),
    useDerivedValue: hook('useDerivedValue', [0]),
    useAnimatedReaction: hook('useAnimatedReaction', [0, 1]),
    withTiming: hook('withTiming', [2]),
    withSpring: hook('withSpring', [2]),
  };
  addLibrary(module);
  return module;
}

/** The Worklets module, whose calls back to the JavaScript runtime take remote functions. */
export function workletsOnUiRuntime(): Record<string, unknown> {
  const actual = jest.requireActual<Record<string, unknown>>('react-native-worklets');
  const scheduleOnRN = actual.scheduleOnRN as (fn: unknown, ...args: unknown[]) => void;
  const runOnJS = actual.runOnJS as (fn: unknown) => unknown;
  const scheduleOnUI = actual.scheduleOnUI as (fn: unknown, ...args: unknown[]) => void;
  const wrapped = {
    ...actual,
    getUIRuntimeHolder: () => ({}),
    scheduleOnRN: (fn: unknown, ...args: unknown[]) => scheduleOnRN(unwrapRemote(fn), ...args),
    runOnJS: (fn: unknown) => runOnJS(unwrapRemote(fn)),
    // The worklet and its arguments go to the UI runtime as captured values do.
    scheduleOnUI: (fn: unknown, ...args: unknown[]) =>
      scheduleOnUI(
        onUiRuntime(fn),
        ...args.map((arg, index) => toUiRuntime(arg, `scheduleOnUI argument ${index}`)),
      ),
  };
  addLibrary(wrapped);
  return wrapped;
}
