/**
 * CHECK BUILD ONLY. What three.js says in its console (a shader that fails, a context lost, an
 * extension missing), kept for the line on the ground that the check writes at each photograph
 * of the home garden (D153), and passed on to the console as before. `rest-signal.tsx` gives
 * `handle` to three.js (`setConsoleFunction`). Pure: where it passes the messages on is given.
 */

export type ThreeConsoleType = 'log' | 'warn' | 'error';

/** The messages kept by default: the last ones. */
const KEPT = 8;

function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return value === null || value === undefined ? String(value) : '[object]';
}

export function createThreeConsoleWatch(
  forward: (type: ThreeConsoleType, message: string, ...params: unknown[]) => void,
  kept = KEPT,
) {
  const messages: string[] = [];
  return {
    handle(type: ThreeConsoleType, message: string, ...params: unknown[]): void {
      if (type !== 'log') {
        messages.push(`${type}: ${[message, ...params].map(textOf).join(' ')}`);
        if (messages.length > kept) messages.splice(0, messages.length - kept);
      }
      forward(type, message, ...params);
    },
    messages: (): readonly string[] => [...messages],
  };
}
