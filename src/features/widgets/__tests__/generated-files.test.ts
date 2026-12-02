/**
 * The files of the widget extension (targets/widgets) that come from the app: they must match it.
 * `npm run widgets:build` writes them again (this test, with WIDGETS_WRITE=1).
 */
import { quranRepository, quranStructure } from '@/data/quran';
import type { VerseKey } from '@/domain/quran';
import { getTranslator, initI18n } from '@/i18n';
import { palette } from '@/ui/tokens';

import { WIDGET_APP_GROUP } from '../config';
import { generatedSwiftSource } from '../swift-sources';
import { buildVerseFile, VERSE_OF_THE_DAY_KEYS } from '../verse-of-the-day';
import { readBytes, readText, repoPath, writeFile } from '../test-support/node-files';

const TARGET = repoPath('targets/widgets');
const WRITE = process.env.WIDGETS_WRITE === '1';

beforeAll(() => initI18n('fr'));

/** Compares a file with what the app makes of it, or writes it when asked to. */
function expectFile(relative: string, content: string | Uint8Array): void {
  const path = repoPath('targets/widgets', relative);
  if (WRITE) writeFile(path, content);
  if (typeof content === 'string') expect(readText(path)).toBe(content);
  else expect(readBytes(path)).toEqual(content);
}

async function verseFileContent(): Promise<string> {
  const texts = new Map<string, string>();
  for (const key of VERSE_OF_THE_DAY_KEYS) {
    texts.set(key, (await quranRepository.getVerse(key as VerseKey, 'uthmani')).text);
  }
  const file = buildVerseFile(VERSE_OF_THE_DAY_KEYS, {
    textOf: (key) => texts.get(key) ?? '',
    structure: quranStructure,
    translate: (language, key, options) => String(getTranslator(language, 'widgets')(key, options)),
  });
  return `${JSON.stringify(file, null, 2)}\n`;
}

describe('the widget extension’s files that come from the app', () => {
  it('the verse list, built from the app’s own data', async () => {
    expectFile('verses-of-the-day.json', await verseFileContent());
  });

  it('the shared names, the colours of the tokens and the words of the locale files', () => {
    expectFile('Generated.swift', generatedSwiftSource());
  });

  it('the two fonts, the same files as the app’s', () => {
    for (const font of ['AmiriQuran-Regular.ttf', 'Fraunces-SemiBold.ttf']) {
      expectFile(font, readBytes(repoPath('assets/fonts', font)));
    }
  });

  it('the bare earth, shown before the app has ever been opened: the app’s own picture', () => {
    expectFile(
      'bare-earth.webp',
      readBytes(repoPath('assets/images/garden/level-1/base/h00-f0.webp')),
    );
  });

  it('the App Group: the same in the app, the extension and the code that writes it', () => {
    const appJson = JSON.parse(readText(repoPath('app.json')));
    const ios = appJson.expo.ios;
    expect(ios.entitlements['com.apple.security.application-groups']).toEqual([WIDGET_APP_GROUP]);
    expect(WIDGET_APP_GROUP).toBe(`group.${ios.bundleIdentifier}`);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const target = require(`${TARGET}/expo-target.config.js`)(appJson.expo);
    expect(target.entitlements['com.apple.security.application-groups']).toEqual([
      WIDGET_APP_GROUP,
    ]);
    expect(target.bundleIdentifier).toBe('.widgets');
    // iOS 16.4, like the app: the iPhone X keeps its widgets (D80).
    expect(target.deploymentTarget).toBe('16.4');
    // The gallery's tint is the action colour of the tokens.
    expect(target.colors.$accent).toEqual({
      color: palette.action.light,
      darkColor: palette.action.dark,
    });
    expect(appJson.expo.plugins).toContain('@bacons/apple-targets');
  });
});
