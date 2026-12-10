/**
 * Le lieu où l'accueil pose son jardin (D142, maquette « accueil v2 ») : l'eau dit l'état du
 * jardin avant qu'on lise. Un lac calme quand on lit, une terre nue avant la première eau, une
 * terre sèche quand le jardin a soif.
 */
import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';

import { buildReadingHistory, type ReadingHistoryName } from '../dev-preview/reading-histories';
import { homeGroundOf } from '../home-garden';
import { buildHomeModel, type HomeReadyModel } from '../home-model';

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

function modelOf(history: ReadingHistoryName): HomeReadyModel {
  return buildHomeModel({
    ...buildReadingHistory(history, TODAY, RANGES),
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

describe('homeGroundOf', () => {
  it('pose le jardin sur un lac quand son eau coule', () => {
    expect(homeGroundOf(modelOf('thriving'))).toBe('lake');
    expect(homeGroundOf(modelOf('first-tree'))).toBe('lake');
  });

  it('pose le jardin assoiffé sur une terre sèche', () => {
    expect(homeGroundOf(modelOf('thirsty'))).toBe('dry');
  });

  it('pose la terre nue du premier jour et du jeune jardin à sec', () => {
    expect(homeGroundOf(modelOf('bare-earth'))).toBe('bare');
    expect(homeGroundOf(modelOf('young-dry'))).toBe('bare');
  });

  it('laisse le jardin mort sur sa terre nue, sans lac', () => {
    expect(homeGroundOf(modelOf('dead'))).toBe('bare');
  });

  it('ne donne jamais autre chose qu’un des trois lieux', () => {
    const histories: ReadingHistoryName[] = [
      'bare-earth',
      'young-dry',
      'first-tree-growing',
      'first-tree',
      'thriving',
      'thirsty',
      'wilting',
      'dying',
      'dead',
      'recovering',
      'khatma-complete',
    ];
    for (const history of histories) {
      expect(['lake', 'dry', 'bare']).toContain(homeGroundOf(modelOf(history)));
    }
  });
});
