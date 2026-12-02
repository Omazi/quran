/**
 * The models of the memorial screens, on the demonstration's khatmas (D59): what the khatma card,
 * the grid and the completion say.
 */
import { quranStructure } from '@/data/quran';
import {
  createDemoMemorialKhatmas,
  DEMO_COMPLETED_MEMORIAL_ID,
  DEMO_MEMORIAL_ID,
} from '@/data/memorial';
import { parseLocalDate } from '@/domain/shared/local-date';

import { firstFreeCell, gridModel, khatmaModel } from '../memorial-model';
import { memorialMoodAt, memorialSkyOf } from '../memorial-sky';

const TODAY = parseLocalDate('2026-11-28');
const SELF = { id: 'self-1', name: 'Omar' };
const RANGES = quranStructure.hizbPageRanges();
const [underWay, complete] = createDemoMemorialKhatmas({
  today: TODAY,
  self: SELF,
  ranges: RANGES,
});

describe('the demonstration', () => {
  it('has the khatma under way and the completed one', () => {
    expect(underWay?.id).toBe(DEMO_MEMORIAL_ID);
    expect(complete?.id).toBe(DEMO_COMPLETED_MEMORIAL_ID);
    expect(complete?.completedOn).toBe(TODAY);
  });
});

describe('the khatma card', () => {
  const model = underWay === undefined ? null : khatmaModel(underWay, SELF.id, TODAY, RANGES);

  it('counts the juz read and the twelve relatives', () => {
    expect(model?.juzDone).toBe(5);
    expect(model?.relatives).toBe(12);
    expect(model?.ring).toHaveLength(30);
  });

  it('gives my part: juz 16, 9 pages read, where to resume (the mockup)', () => {
    expect(model?.myPart).toMatchObject({ kind: 'juz', number: 16, pagesRead: 9 });
    expect(model?.myPart?.nextPage).toBe((model?.myPart?.firstPage ?? 0) + 9);
  });

  it('names who read today, Sarah first', () => {
    expect(model?.readToday.map((person) => person.name)).toEqual(['Sarah', 'Ibrahim', 'Taghread']);
  });

  it('grows the garden past its first step, and keeps it short of the last', () => {
    expect(model?.gardenStep).toBeGreaterThan(8);
    expect(model?.gardenStep).toBeLessThan(60);
    expect(model?.completion).toBeNull();
  });
});

describe('the grid', () => {
  it('opens on the first free juz, and says who reads the others', () => {
    if (underWay === undefined) throw new Error('no demo');
    const cells = gridModel(underWay, SELF.id, 'juz', RANGES);
    expect(cells).toHaveLength(30);
    expect(firstFreeCell(cells)).toBe(11);
    expect(cells[16]).toMatchObject({ number: 17, status: 'free', canTake: true, firstPage: 322 });
    expect(cells[0]?.readers.map((person) => person.initial)).toEqual(['K']);
    expect(cells[15]?.readers[0]).toMatchObject({ isSelf: true, avatar: { color: 'self' } });
  });

  it('lists the 60 hizb in hizb mode', () => {
    if (underWay === undefined) throw new Error('no demo');
    expect(gridModel(underWay, SELF.id, 'hizb', RANGES)).toHaveLength(60);
  });

  it('lets nothing be taken once the khatma is complete', () => {
    if (complete === undefined) throw new Error('no demo');
    expect(gridModel(complete, SELF.id, 'juz', RANGES).some((cell) => cell.canTake)).toBe(false);
  });
});

describe('the completion', () => {
  it('names the readers, the person using the app last, in 19 days', () => {
    if (complete === undefined) throw new Error('no demo');
    const model = khatmaModel(complete, SELF.id, TODAY, RANGES);
    expect(model.gardenStep).toBe(60);
    expect(model.completion?.days).toBe(19);
    expect(model.completion?.names.at(-1)).toBeNull();
    expect(model.completion?.names.slice(0, 2)).toEqual(['Khadija', 'Mostapha']);
  });
});

describe('the memorial sky', () => {
  it.each([
    [5.5, false, 'dawn'],
    [9, false, 'dawn'],
    [14, false, 'dusk'],
    [18, false, 'dusk'],
    [22, false, 'night'],
    [9, true, 'night'],
  ] as const)('at %s (Dark Mode %s) is the %s', (hour, isDark, mood) => {
    expect(memorialMoodAt(hour, isDark)).toBe(mood);
  });

  it('never shows the noon blue, and lets only the grains of light live at night', () => {
    const night = memorialSkyOf('night', false);
    expect(night.appearance).toBe('dark');
    expect(night.life.fireflies).toBeGreaterThan(0);
    expect(night.life).toMatchObject({ leaves: 0, butterflies: 0, birds: 0 });
    expect(memorialSkyOf('night', true).life.fireflies).toBe(0);
    expect(memorialSkyOf('dawn', false).life.fireflies).toBe(0);
  });

  it('keeps the shared khatma under the still twilight, light words, stars and no moon (D94)', () => {
    const twilight = memorialSkyOf('twilight', false);
    expect(twilight.appearance).toBe('dark');
    expect(twilight.life).toMatchObject({ fireflies: 0, leaves: 0, butterflies: 0, birds: 0 });
    // The mockup's dusk: as much night as its 0.6, the sun set, the moon not risen yet.
    expect(twilight.lightsSky.stars).toBeGreaterThan(0.5);
    expect(twilight.lightsSky.moon.on).toBe(0);
  });
});
