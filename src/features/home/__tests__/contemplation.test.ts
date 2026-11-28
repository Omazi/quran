import { getTranslator, initI18n } from '@/i18n';

import { setContemplating, signatureInkOf, signatureKey } from '../contemplation';

beforeAll(() => initI18n('fr'));
afterEach(() => setContemplating(false));

describe('the signature of a contemplated garden (v3)', () => {
  const inks = { dark: '#1D2A23', light: '#F1EADB' };

  it('takes its ink from the foot of the sky, not from the theme', () => {
    // The peach foot of a sunset sky, while the theme is already the night's.
    expect(signatureInkOf('#F2B286', inks)).toBe(inks.dark);
    // The deep blue foot of the night.
    expect(signatureInkOf('#1B2440', inks)).toBe(inks.light);
  });

  it('is signed with the person’s name, elided in French before a vowel', () => {
    const fr = getTranslator('fr', 'home');
    const sign = (name: string | null) => {
      const { key, name: shown } = signatureKey(name);
      return fr(key, { name: shown });
    };
    expect(sign('Omar')).toBe('Le jardin d’Omar');
    expect(sign('Sarah')).toBe('Le jardin de Sarah');
    expect(sign('Hind')).toBe('Le jardin d’Hind');
    expect(sign(null)).toBe('Mon jardin');
    expect(sign('  ')).toBe('Mon jardin');
  });

  it('reads well in English and Arabic', () => {
    const { key, name } = signatureKey('Omar');
    expect(getTranslator('en', 'home')(key, { name })).toBe('Omar’s garden');
    expect(getTranslator('ar', 'home')(key, { name })).toBe('حديقة Omar');
  });
});
