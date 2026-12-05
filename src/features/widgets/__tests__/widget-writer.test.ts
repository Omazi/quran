import { quranStructure } from '@/data/quran';
import type { WidgetFiles, WidgetPictureCopy } from '@/data/widgets';
import { parseLocalDate } from '@/domain/shared/local-date';
import { LEVEL_1_ART, type GardenArt } from '@/features/garden';
import { buildReadingHistory } from '@/features/home/dev-preview/reading-histories';
import { getTranslator, initI18n } from '@/i18n';

import { WIDGET_KINDS } from '../config';
import type { WidgetSnapshot } from '../widget-snapshot';
import { writeWidgetSnapshot } from '../widget-writer';

const TODAY = parseLocalDate('2026-11-24');
const RANGES = quranStructure.hizbPageRanges();

beforeAll(() => initI18n('fr'));

function fakeFiles(isAvailable = true) {
  const written: { snapshot: WidgetSnapshot; pictures: readonly WidgetPictureCopy[] }[] = [];
  const reloaded: (string | undefined)[] = [];
  const files: WidgetFiles = {
    isAvailable: () => isAvailable,
    write: async (json, pictures) => {
      written.push({ snapshot: JSON.parse(json), pictures });
    },
    reload: (kind) => {
      reloaded.push(kind);
    },
  };
  return { files, written, reloaded };
}

function inputFor(
  art: GardenArt = LEVEL_1_ART,
  goal?: number,
  story: Parameters<typeof buildReadingHistory>[0] = 'thirsty',
) {
  const history = buildReadingHistory(story, TODAY, RANGES);
  return {
    home: {
      ...history,
      settings: { ...history.settings, dailyGoalPages: goal ?? history.settings.dailyGoalPages },
      today: TODAY,
      hizbPageRanges: RANGES,
    },
    now: new Date('2026-11-24T12:00:00Z'),
    place: { latitude: 48.85, longitude: 2.35 },
    language: 'fr' as const,
    gender: null,
    translate: (namespace: 'widgets' | 'home' | 'garden', key: string, options = {}) =>
      String(getTranslator('fr', namespace)(key, options as Record<string, string>)),
    art,
  };
}

/** Jest gives a bundled image as whatever its asset transform makes: any source becomes a file. */
let resolved = 0;
const resolveAsFile = async () => {
  resolved += 1;
  return `file:///bundle/${resolved}.webp`;
};

describe('writeWidgetSnapshot', () => {
  it('writes the snapshot and every picture it names, once each, then redraws the garden widget', async () => {
    const { files, written, reloaded } = fakeFiles();
    await expect(
      writeWidgetSnapshot(inputFor(), { files, resolvePicture: resolveAsFile }),
    ).resolves.toBe('written');
    expect(written).toHaveLength(1);
    const [{ snapshot, pictures }] = written as [(typeof written)[number]];
    const files_ = pictures.map((picture) => picture.file);
    expect(new Set(files_).size).toBe(files_.length);
    for (const picture of snapshot.pictures) {
      expect(files_).toContain(picture.baseFile);
      if (picture.waterFile !== null) expect(files_).toContain(picture.waterFile);
    }
    expect(pictures.every((picture) => picture.sourceUri.startsWith('file:///bundle/'))).toBe(true);
    expect(reloaded).toEqual([WIDGET_KINDS.garden]);
  });

  it('copies the picture of the first water with the bare earth it lies on (D111)', async () => {
    const { files, written } = fakeFiles();
    const asked: unknown[] = [];
    await expect(
      writeWidgetSnapshot(inputFor(LEVEL_1_ART, undefined, 'first-pages'), {
        files,
        resolvePicture: async (source) => {
          asked.push(source);
          return 'file:///bundle/picture.webp';
        },
      }),
    ).resolves.toBe('written');
    const [{ pictures }] = written as [(typeof written)[number]];
    // Named by the art (its level and the set of its pictures) and by the picture.
    expect(pictures.map((picture) => picture.file)).toContain(
      `${LEVEL_1_ART.key}-first-water-p02.webp`,
    );
    expect(pictures.map((picture) => picture.file)).toContain(
      `${LEVEL_1_ART.key}-base-h00-f0.webp`,
    );
    expect(asked).toContain(LEVEL_1_ART.firstWater?.(2));
  });

  it('does nothing where there is no App Group (Android, a build without it)', async () => {
    const { files, written, reloaded } = fakeFiles(false);
    await expect(
      writeWidgetSnapshot(inputFor(), { files, resolvePicture: resolveAsFile }),
    ).resolves.toBe('unavailable');
    expect(written).toEqual([]);
    expect(reloaded).toEqual([]);
  });

  it('keeps the last snapshot when a picture cannot be had', async () => {
    const { files, written } = fakeFiles();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(
      writeWidgetSnapshot(inputFor(), { files, resolvePicture: async () => null }),
    ).resolves.toBe('failed');
    expect(written).toEqual([]);
    warn.mockRestore();
  });

  it('keeps the last snapshot when the data cannot be read', async () => {
    const { files, written } = fakeFiles();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(
      writeWidgetSnapshot(inputFor(LEVEL_1_ART, 0), { files, resolvePicture: resolveAsFile }),
    ).resolves.toBe('failed');
    expect(written).toEqual([]);
    warn.mockRestore();
  });
});
