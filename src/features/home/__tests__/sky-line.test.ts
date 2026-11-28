import { getTranslator, initI18n } from '@/i18n';

import { homeLineOf, homeLineText } from '../sky-line';

beforeAll(() => initI18n('fr'));

describe('homeLineOf (the line above "Ton jardin", v3)', () => {
  it('a thirsty garden says how long it has been without water, before the sky', () => {
    expect(
      homeLineOf(
        { layout: 'thirsty', daysWithoutReading: 3 },
        { kind: 'sunset-soon', minutes: 36 },
      ),
    ).toEqual({ kind: 'drought', days: 3 });
  });

  it('near sunrise and sunset, the sky', () => {
    expect(
      homeLineOf({ layout: 'growing', daysWithoutReading: null }, { kind: 'sunset-now' }),
    ).toEqual({ kind: 'sun', notice: { kind: 'sunset-now' } });
  });

  it('otherwise, the date', () => {
    expect(homeLineOf({ layout: 'growing', daysWithoutReading: null }, null)).toEqual({
      kind: 'date',
    });
    // A dead or complete garden has its own screen: the date, as before.
    expect(homeLineOf({ layout: 'dead', daysWithoutReading: 20 }, null)).toEqual({ kind: 'date' });
  });
});

describe('homeLineText', () => {
  const fr = getTranslator('fr', 'home');
  const en = getTranslator('en', 'home');
  const ar = getTranslator('ar', 'home');

  it('says the minutes to the sunset in each language', () => {
    const line = { kind: 'sun', notice: { kind: 'sunset-soon', minutes: 36 } } as const;
    expect(homeLineText(line, fr)).toBe('Le soleil se couche dans 36 min');
    expect(homeLineText(line, en)).toBe('The sun sets in 36 min');
    expect(homeLineText(line, ar)).toBe('تغرب الشمس بعد 36 دقيقة');
  });

  it('uses the Arabic dual and the small plural', () => {
    expect(homeLineText({ kind: 'sun', notice: { kind: 'sunrise-soon', minutes: 2 } }, ar)).toBe(
      'تشرق الشمس بعد دقيقتين',
    );
    expect(homeLineText({ kind: 'sun', notice: { kind: 'sunrise-soon', minutes: 5 } }, ar)).toBe(
      'تشرق الشمس بعد 5 دقائق',
    );
  });

  it('says the drought without blame', () => {
    expect(homeLineText({ kind: 'drought', days: 3 }, fr)).toBe('Sans eau depuis 3 jours');
    expect(homeLineText({ kind: 'drought', days: 1 }, fr)).toBe('Sans eau depuis 1 jour');
  });

  it('gives nothing for the date: the header writes it', () => {
    expect(homeLineText({ kind: 'date' }, fr)).toBeNull();
  });
});
