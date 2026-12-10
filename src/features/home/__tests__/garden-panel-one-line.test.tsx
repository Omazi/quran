/**
 * « Le quai en un seul bloc » (maquette « accueil v2 » du 6 décembre 2026, D142) : « Aujourd'hui »
 * au début de la ligne, « 3 pages sur 5 » au bout de la même ligne, le fil d'eau juste dessous,
 * puis le bouton sur toute la largeur. Une seule mise en page, en toutes langues et à toutes les
 * tailles de texte : la bascule « côte à côte / empilé » de D124 et D128, et les comptes mesurés
 * en cachette, n'existent plus — c'est elle qui dessinait le compte sur deux lignes pendant deux
 * images à chaque ouverture.
 */
import { render, screen } from '@testing-library/react-native';

import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { buildReadingHistory } from '../dev-preview/reading-histories';
import { GardenPanel } from '../garden-panel';
import { buildHomeModel, type HomeReadyModel } from '../home-model';

const TODAY = parseLocalDate('2026-11-24');
const MODEL: HomeReadyModel = buildHomeModel({
  ...buildReadingHistory('six-pages', TODAY, quranStructure.hizbPageRanges()),
  today: TODAY,
  hizbPageRanges: quranStructure.hizbPageRanges(),
});
const GOAL = MODEL.today.goalPages;

const panel = (pagesShown: number) => (
  <GardenPanel
    model={MODEL}
    appearance="light"
    veil={0}
    pagesShown={pagesShown}
    onRead={() => undefined}
  />
);
const row = () => screen.getByTestId('home-today', { includeHiddenElements: true });

/** The order of the foot's pieces, from the top: the words, the thread, the button. */
function pieceOrder(): string[] {
  const inside = screen.getByTestId('home-panel', { includeHiddenElements: true });
  const named: string[] = [];
  const walk = (node: { props: Record<string, unknown>; children: unknown[] }) => {
    const id: unknown = node.props.testID;
    if (typeof id === 'string' && ['home-today', 'home-today-bar', 'home-read'].includes(id)) {
      if (!named.includes(id)) named.push(id);
    }
    for (const child of node.children) {
      if (typeof child !== 'string') walk(child as typeof node);
    }
  };
  walk(inside);
  return named;
}

beforeEach(async () => {
  setDeviceConditions({ fontScale: 1 });
  await showLanguage('fr');
});
afterEach(async () => {
  await resetDeviceConditions();
});

describe('le quai en un seul bloc (D142)', () => {
  it('met « Aujourd’hui » et le compte sur la même ligne, le fil dessous, le bouton en dernier', async () => {
    await render(panel(3));
    expect(pieceOrder()).toEqual(['home-today', 'home-today-bar', 'home-read']);
    expect(row()).toHaveStyle({ flexDirection: 'row' });
    expect(screen.getByText('Aujourd’hui', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText(`3 pages sur ${GOAL}`, { includeHiddenElements: true })).toBeTruthy();
  });

  it.each([1, 2, 3.5])('garde la même ligne à la taille de texte %s', async (scale) => {
    setDeviceConditions({ fontScale: scale });
    await render(panel(GOAL + 1));
    expect(row()).toHaveStyle({ flexDirection: 'row' });
  });

  it('garde la même ligne en arabe', async () => {
    await showLanguage('ar');
    await render(panel(1));
    expect(row()).toHaveStyle({ flexDirection: 'row' });
  });

  it('ne mesure plus aucun compte en cachette', async () => {
    await render(panel(1));
    for (const count of [0, 2, 10, 40]) {
      expect(
        screen.queryByTestId(`home-today-widest-${count}`, { includeHiddenElements: true }),
      ).toBeNull();
    }
  });

  it('dit « Objectif atteint » au bout de la ligne du jour', async () => {
    await render(panel(GOAL));
    expect(screen.getByText('Objectif atteint', { includeHiddenElements: true })).toBeTruthy();
    expect(pieceOrder()).toEqual(['home-today', 'home-today-bar', 'home-read']);
  });

  it('ne fait lire la ligne du jour qu’une fois : par le fil', async () => {
    await render(panel(3));
    // Les mots du jour sont une image : seul le fil parle, avec son nom et sa valeur.
    expect(row().props.accessibilityElementsHidden).toBe(true);
    expect(row().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(screen.queryByText('Aujourd’hui')).toBeNull();
    const bar = screen.getByTestId('home-today-bar');
    expect(bar.props.accessibilityLabel).toBe('Aujourd’hui');
    // VoiceOver hears the day as it is, at once; only the drawing waits for the drop (D90).
    expect(bar.props.accessibilityValue).toMatchObject({
      text: `${MODEL.today.pagesRead} page sur ${GOAL}`,
    });
  });
});
