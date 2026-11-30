import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { calloutContentOf, type CalloutTranslators } from '../callout-content';
import { buildReadingHistory, type ReadingHistoryName } from '../dev-preview/reading-histories';
import { buildHomeModel, type HomeReadyModel } from '../home-model';

const TODAY = parseLocalDate('2026-11-24');
const RANGES = quranStructure.hizbPageRanges();

function modelOf(history: ReadingHistoryName): HomeReadyModel {
  return buildHomeModel({
    ...buildReadingHistory(history, TODAY, RANGES),
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

async function translators(language: 'fr' | 'ar' = 'fr'): Promise<CalloutTranslators> {
  const i18n = await showLanguage(language);
  return {
    home: i18n.getFixedT(language, 'home'),
    garden: i18n.getFixedT(language, 'garden'),
    language,
  };
}

/** A thriving garden whose date palm grows, 3 pages of 10 read: the approved mockup. */
function palmModel(): HomeReadyModel {
  const model = modelOf('thriving');
  const next = model.garden.nextElement;
  if (next === null) throw new Error('hizb 24 has a next element');
  return {
    ...model,
    garden: {
      ...model.garden,
      nextElement: { ...next, element: { ...next.element, kind: 'date-palm' }, growth: 0.3 },
    },
    growingPages: { read: 3, total: 10 },
  };
}

describe('calloutContentOf: what the callout says, the words of the card it replaces', () => {
  it('a growing plant: « Un palmier-dattier pousse », « Hizb 25 : 3 pages sur 10 », pinned to it', async () => {
    const content = calloutContentOf(palmModel(), await translators());
    expect(content).toMatchObject({
      title: 'Un palmier-dattier pousse',
      detail: 'Hizb 25\u00a0: 3 pages sur 10',
      note: null,
      anchor: 'growth',
      opensGrowth: true,
      testID: 'home-growing',
    });
    expect(content.accessibilityLabel).toBe(
      'Un palmier-dattier pousse, Hizb 25\u00a0: 3 pages sur 10',
    );
  });

  it.each<ReadingHistoryName>(['thirsty', 'wilting', 'dying'])(
    'a %s garden: the plant waits for the person, never a reproach',
    async (history) => {
      const model = modelOf(history);
      const content = calloutContentOf(model, await translators());
      expect(content.title).toMatch(/t’attend$/);
      expect(content.anchor).toBe('growth');
      expect(content.opensGrowth).toBe(true);
      expect(content.testID).toBe(`home-notice-${history}`);
    },
  );

  it('the bare earth: the first plant, pinned where it will grow', async () => {
    const model = modelOf('bare-earth');
    const content = calloutContentOf(model, await translators());
    expect(content.anchor).toBe(model.garden.nextElement === null ? 'centre' : 'growth');
    expect(content.title.length).toBeGreaterThan(0);
    expect(content.detail).not.toBeNull();
  });

  it('a garden watered again today says what grows, as before (the good news is told apart)', async () => {
    const content = calloutContentOf(modelOf('recovering'), await translators());
    expect(content.testID).toBe('home-growing');
    expect(content.anchor).toBe('growth');
  });

  it('nothing grows (the garden on display is complete): the hizb count, at the fountain, not a button', async () => {
    const model = palmModel();
    const complete: HomeReadyModel = {
      ...model,
      garden: { ...model.garden, nextElement: null },
      hizb: { ...model.hizb, completed: 60, inProgress: null, pagesLeft: null },
      growingPages: null,
    };
    const content = calloutContentOf(complete, await translators());
    expect(content).toMatchObject({
      title: '60 hizb sur 60',
      detail: null,
      anchor: 'centre',
      opensGrowth: false,
      testID: 'home-hizb-count',
      accessibilityLabel: '60 hizb sur 60',
    });
  });

  it('changes its key when the growing plant changes: the entrance plays then, and only then', async () => {
    const t = await translators();
    const palm = calloutContentOf(palmModel(), t);
    const fewerPages = calloutContentOf(
      { ...palmModel(), growingPages: { read: 4, total: 10 } },
      t,
    );
    const other = modelOf('thriving');
    const next = other.garden.nextElement;
    if (next === null) throw new Error('hizb 24 has a next element');
    const olive = calloutContentOf(
      {
        ...other,
        garden: {
          ...other.garden,
          nextElement: { ...next, element: { ...next.element, kind: 'olive' } },
        },
      },
      t,
    );
    expect(fewerPages.itemKey).toBe(palm.itemKey);
    expect(olive.itemKey).not.toBe(palm.itemKey);
  });

  it('speaks Arabic', async () => {
    const content = calloutContentOf(palmModel(), await translators('ar'));
    expect(content.title).toBe('نخلة تنمو');
    expect(content.detail).toContain('الحزب 25');
  });

  it('the first hizb ties reading to the garden: « Chaque page lue fait grandir ton jardin »', async () => {
    const content = calloutContentOf(modelOf('first-pages'), await translators());
    expect(content.detail).toBe('Hizb 1\u00a0: 2 pages sur 11');
    expect(content.note).toBe('Chaque page lue fait grandir ton jardin');
    expect(content.accessibilityLabel).toContain('Chaque page lue fait grandir ton jardin');
    // Past the first hizb, the callout keeps its two lines.
    expect(calloutContentOf(modelOf('thriving'), await translators()).note).toBeNull();
  });

  it('on the bare earth, before the first page, says what that page will do (rendu 4.5)', async () => {
    const content = calloutContentOf(modelOf('bare-earth'), await translators());
    expect(content.detail).toBe('Hizb 1\u00a0: 0 page sur 11');
    expect(content.note).toBe('Ta première page fait couler l’eau.');
    expect(content.accessibilityLabel).toContain('Ta première page fait couler l’eau.');
  });
});
