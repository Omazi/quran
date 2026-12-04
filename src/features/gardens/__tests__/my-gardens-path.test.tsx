/**
 * « Mes jardins », lot 5 of the A-to-Z audit (D109; board `10-mes-jardins`, approved by the owner on
 * 4 December 2026): the path as a fil d'eau, gold for a khatma completed, water for the one in
 * progress; the gardens to come as rows, each with the sky of its hour; « Partager » inside its card;
 * the seven gardens on one screen.
 */
import { render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { HIZB_PAGE_RANGES } from '@/domain/khatm/__fixtures__/hizb-page-ranges';
import {
  buildCompletedKhatmas,
  day,
  pageRange,
  readPages,
} from '@/domain/khatm/__fixtures__/journal-builders';
import { getProgression, levelPath } from '@/domain/levels';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { pieceSizes } from '@/ui';
import {
  APPEARANCES_AND_DIRECTIONS,
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  touchTargetHeight,
} from '@/ui/test-support/environment';

import { pathMarksOf } from '../garden-path';
import { MyGardensScreen } from '../my-gardens-screen';

afterEach(resetDeviceConditions);

const START = day('2026-03-01');
const oneKhatmaThenNine = readPages(
  buildCompletedKhatmas(1, START, 10),
  2,
  pageRange(1, 91),
  day('2026-04-01'),
);
const progression = getProgression(oneKhatmaThenNine, HIZB_PAGE_RANGES);
const firstDay = getProgression(readPages([], 1, pageRange(1, 1), START), HIZB_PAGE_RANGES);

describe('the path of the seven gardens (pure)', () => {
  it('marks the completed gardens gold, the one in progress water, the others ahead', () => {
    const marks = pathMarksOf(levelPath(progression));
    expect(marks.map((mark) => mark.node)).toEqual([
      'done',
      'now',
      'ahead',
      'ahead',
      'ahead',
      'ahead',
      'ahead',
    ]);
  });

  it('runs gold between khatmas, from gold into water up to the garden in progress, then an empty channel', () => {
    const marks = pathMarksOf(levelPath(progression));
    expect(marks[0]).toMatchObject({ above: 'none', below: 'gold' });
    expect(marks[1]).toMatchObject({ above: 'goldToWater', below: 'track' });
    expect(marks[2]).toMatchObject({ above: 'track', below: 'track' });
    expect(marks[6]).toMatchObject({ above: 'track', below: 'none' });
  });

  it('starts in water when no khatma is completed yet', () => {
    const marks = pathMarksOf(levelPath(firstDay));
    expect(marks[0]).toMatchObject({ node: 'now', above: 'none', below: 'track' });
  });

  it('keeps gold all the way between completed khatmas', () => {
    const two = getProgression(buildCompletedKhatmas(2, START, 10), HIZB_PAGE_RANGES);
    const marks = pathMarksOf(levelPath(two));
    expect(marks.slice(0, 3).map((mark) => mark.node)).toEqual(['done', 'done', 'now']);
    expect(marks[1]).toMatchObject({ above: 'gold', below: 'gold' });
    expect(marks[2]).toMatchObject({ above: 'goldToWater' });
  });

  it('refuses an empty path', () => {
    expect(() => pathMarksOf([])).toThrow(RangeError);
  });
});

describe('« Mes jardins » on screen', () => {
  it('shows the gardens to come as rows, with how to reach them and a padlock, their names secret', async () => {
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    const ordinals = ['deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième'];
    for (let level = 3; level <= 7; level += 1) {
      const ordinal = ordinals[level - 3];
      const row = screen.getByLabelText(
        `Jardin ${level}, encore secret. Il s’ouvre après ta ${ordinal} khatma.`,
      );
      expect(within(row).getByText(`Jardin ${level}`)).toBeOnTheScreen();
      expect(within(row).getByText(`Après ta ${ordinal} khatma`)).toBeOnTheScreen();
      expect(
        screen.getByTestId(`my-gardens-level-${level}-lock`, { includeHiddenElements: true }),
      ).toBeTruthy();
      expect(StyleSheet.flatten(row.props.style).minHeight).toBe(pieceSizes.gardenPath.rowHeight);
    }
    for (const secret of ['Verger au bord de l’eau', 'Jardin de nuit', 'Cerisiers en fleurs']) {
      expect(screen.queryByText(secret)).toBeNull();
    }
  });

  it('says the garden in progress is in progress, and draws its node on the path', async () => {
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    expect(screen.getByText('Jardin 2 · en cours')).toBeOnTheScreen();
    for (const [level, node] of [
      [1, 'done'],
      [2, 'now'],
      [3, 'ahead'],
    ] as const) {
      expect(
        screen.getByTestId(`my-gardens-node-${level}-${node}`, { includeHiddenElements: true }),
      ).toBeTruthy();
    }
  });

  it('puts « Partager » inside the card of its khatma, still its own button for VoiceOver', async () => {
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    const card = screen.getByTestId('my-gardens-level-1');
    const share = within(card).getByRole('button', { name: 'Partager le badge de la khatma 1' });
    expect(touchTargetHeight(share)).toBeGreaterThanOrEqual(44);
    for (let node = share.parent; node !== null; node = node.parent) {
      expect(node.props.accessible).not.toBe(true);
    }
  });

  it('keeps the earned and the growing gardens as cards one element each, a little lower', async () => {
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    const earned = screen.getByLabelText(
      'Jardin 1, Cour à fontaine, Achevé, Khatma 1, le 7 mars 2026',
    );
    expect(StyleSheet.flatten(earned.props.style).minHeight).toBe(pieceSizes.gardenPath.cardHeight);
  });

  it.each(APPEARANCES_AND_DIRECTIONS)(
    'lays out without physical sides (%o)',
    async (conditions) => {
      setDeviceConditions(conditions);
      await showLanguage(conditions.rightToLeft ? 'ar' : 'fr');
      await render(<MyGardensScreen progression={progression} garden={null} />);
      expect(directionDependentStyles(screen.getByTestId('my-gardens'))).toEqual([]);
    },
  );
});
