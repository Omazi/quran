/**
 * Mémoriser, the choice of a surah (D120): « Apprendre par cœur » was written twice, in the pill of
 * the top bar and in the large title under it, and the pill cut it at 320 points (« Apprendre
 * par … »). The large title says it once; the bar keeps its back button and no title
 * (toolbars.md › Titles: if titling a toolbar seems redundant, leave the title area empty).
 */

import { render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { PickScreen } from '../pick-screen';

describe('Mémoriser, the choice of a surah', () => {
  it.each([
    ['fr', 'Apprendre par cœur', 'Retour'],
    ['en', null, null],
    ['ar', null, null],
  ] as const)('says its title once, as its large title (%s)', async (language, title, back) => {
    const i18n = await showLanguage(language);
    await render(<PickScreen onOpenSurah={jest.fn()} onLeave={jest.fn()} />);
    const name = title ?? i18n.t('memorize:pick.title');
    expect(screen.getAllByText(name)).toHaveLength(1);
    expect(screen.getAllByRole('header', { name })).toHaveLength(1);
    // The way back stays, named.
    expect(screen.getByRole('button', { name: back ?? i18n.t('memorize:back') })).toBeOnTheScreen();
  });
});
