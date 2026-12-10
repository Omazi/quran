/**
 * La série sur le ciel, sans capsule de verre (maquette « accueil v2 », D142) : « 26 jours de
 * suite » écrit avec son signe d'eau, au bout de la ligne de la date. Raison : la capsule de
 * verre ressemblait à un bouton et n'en était pas un (`liquid-glass` › Where the material
 * belongs : le verre est pour ce qui agit ou flotte). Sur un dégradé (jardin mort, khatma finie),
 * la pastille de l'appli reste.
 */
import { render, screen } from '@testing-library/react-native';

import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { HomeHeader } from '../home-header';

const TODAY = parseLocalDate('2026-12-06');

const header = (glass: { appearance: 'light' | 'dark'; veil: number } | undefined) => (
  <HomeHeader
    today={TODAY}
    streak={{ kind: 'days', days: 26 }}
    title="Un oranger pousse"
    subtitle="Hizb 25 : 3 pages sur 10"
    glass={glass}
  />
);

/** Combien de vues (hors textes et icônes) se trouvent sous `node`. */
function viewsInside(node: unknown): number {
  let count = 0;
  const walk = (current: { type?: unknown; children: unknown[] }) => {
    for (const child of current.children) {
      if (typeof child === 'string') continue;
      const next = child as { type?: unknown; children: unknown[] };
      if (next.type === 'View') count += 1;
      walk(next);
    }
  };
  walk(node as { children: unknown[] });
  return count;
}

beforeEach(async () => {
  await showLanguage('fr');
});

describe('la série au bout de la ligne de la date (D142)', () => {
  it('est écrite sur le ciel, sans verre sous elle', async () => {
    await render(header({ appearance: 'light', veil: 0.4 }));
    expect(screen.getByTestId('home-streak-text')).toHaveTextContent('26 jours de suite');
    // Rien entre la ligne et les mots : la capsule de verre était une vue de plus, avec sa
    // teinte et son bord. Le signe d'eau et les mots sont posés sur le ciel.
    const row = screen.getByTestId('home-streak', { includeHiddenElements: true });
    expect(viewsInside(row)).toBe(0);
    expect(row).toHaveStyle({ flexDirection: 'row' });
  });

  it('se dit en entier à VoiceOver, une seule fois', async () => {
    await render(header({ appearance: 'light', veil: 0.4 }));
    const streak = screen.getByTestId('home-streak', { includeHiddenElements: true });
    expect(streak.props.accessibilityLabel).toBe('26 jours d’arrosage de suite');
    expect(streak.props.accessible).toBe(true);
  });

  it('garde la pastille de l’appli hors du ciel (jardin mort, khatma finie)', async () => {
    await render(header(undefined));
    expect(screen.getByTestId('home-streak', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('26 jours de suite', { includeHiddenElements: true })).toBeTruthy();
  });
});
