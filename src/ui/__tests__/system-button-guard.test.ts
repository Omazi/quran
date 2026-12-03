/**
 * The system button (`Button` of `@/ui`: SwiftUI's, through Expo UI) only inside a grouped list
 * (D87). On the owner's iPhone, the two system buttons of the listening screen, each in a `Host` of
 * its own sized to its content, never answered the finger, while every `Pressable` of the app
 * did. Inside a `ListSection` the list is the host and the row is the button: those stay. Anywhere
 * else a screen uses `ActionButton`, the app's own capsule.
 */
const { readFileSync, readdirSync, statSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string) => string[];
  statSync: (path: string) => { isDirectory: () => boolean };
}>('node:fs');
const { resolve, relative } = jest.requireActual<{
  resolve: (...segments: string[]) => string;
  relative: (from: string, to: string) => string;
}>('node:path');

const ROOT = resolve(expect.getState().testPath ?? '', '../../../..');
const SCANNED = ['src/app', 'src/features'];

/** Files whose system buttons are rows of a grouped list (a `ListSection`), and how many. */
const IN_LISTS: Readonly<Record<string, number>> = {
  'src/features/settings/settings-screen.tsx': 2,
  'src/features/settings/reminders-section.tsx': 2,
  // Réglages › Notifications (D100): the permission's two ways, in a section of its list.
  'src/features/reminders/notifications-screen.tsx': 2,
};

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = resolve(directory, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return name.endsWith('.tsx') ? [path] : [];
  });
}

/** The `<Button` elements of a file that imports `Button` from `@/ui`. */
function systemButtons(source: string): number {
  const importsButton = /import\s*\{[^}]*\bButton\b[^}]*\}\s*from\s*'@\/ui'/.test(source);
  return importsButton ? (source.match(/<Button\b/g) ?? []).length : 0;
}

describe('the system button stays inside grouped lists (D87)', () => {
  const found = Object.fromEntries(
    SCANNED.flatMap((folder) => sourceFiles(resolve(ROOT, folder)))
      .map((path) => [relative(ROOT, path), systemButtons(readFileSync(path, 'utf8'))] as const)
      .filter(([, count]) => count > 0),
  );

  it('no screen draws a system button on its own: only the rows of a list', () => {
    expect(found).toEqual(IN_LISTS);
  });

  it('the listening screens, the reader, the home and the lost address use the app’s capsules', () => {
    for (const file of [
      'src/features/listening/views/listening-view.tsx',
      'src/features/listening/views/outcome-view.tsx',
      'src/features/listening/views/passages-view.tsx',
      'src/features/reader/reader-screen.tsx',
      'src/features/home/home-screen.tsx',
      'src/app/+not-found.tsx',
    ]) {
      expect(found[file]).toBeUndefined();
    }
  });
});
