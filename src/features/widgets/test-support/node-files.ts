/**
 * Files of the repository, for the tests (Jest runs in Node). The project compiles without Node's
 * type definitions: the few functions needed are typed here, as in the listening tests.
 */
const fs = jest.requireActual<{
  readdirSync: (path: string) => string[];
  readFileSync: { (path: string, encoding: 'utf8'): string; (path: string): Uint8Array };
  writeFileSync: (path: string, content: string | Uint8Array) => void;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

/** The root of the repository: what comes before `/src/` in the running test's path. */
export const REPO_ROOT = (expect.getState().testPath ?? '').split('/src/')[0] ?? '';

export const repoPath = (...segments: string[]): string => resolve(REPO_ROOT, ...segments);
export const readText = (path: string): string => fs.readFileSync(path, 'utf8');
export const readBytes = (path: string): Uint8Array => fs.readFileSync(path);
export const writeFile = (path: string, content: string | Uint8Array): void =>
  fs.writeFileSync(path, content);
export const listNames = (path: string): string[] => fs.readdirSync(path);
