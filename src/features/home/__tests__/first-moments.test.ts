/**
 * The moments seen once in the life of a garden (D111): « La première eau de ton jardin » after
 * the very first page, « Rien de plus n'est demandé aujourd'hui » at the first goal reached.
 */
import { resources } from '@/i18n/resources';

import {
  feedbackOfMoment,
  isFirstGoalReached,
  isFirstWaterComing,
  readFirstMoments,
  wordsAfterMoment,
  type FirstMomentsSeen,
} from '../first-moments';

const NONE: FirstMomentsSeen = { water: false, goal: false };

describe('« La première eau »: when it comes', () => {
  const coming = { hizbCompleted: 0, growingHizb: 1, shownRead: 0, read: 1 };

  it('comes back from the very first page read', () => {
    expect(isFirstWaterComing(coming, NONE)).toBe(true);
    // Several pages read before coming back: it is still the first water.
    expect(isFirstWaterComing({ ...coming, read: 3 }, NONE)).toBe(true);
  });

  it('comes once in the life of a garden', () => {
    expect(isFirstWaterComing(coming, { ...NONE, water: true })).toBe(false);
  });

  it('does not come before a page is read, nor for the pages after the first return', () => {
    expect(isFirstWaterComing({ ...coming, read: 0 }, NONE)).toBe(false);
    expect(isFirstWaterComing({ ...coming, shownRead: 1, read: 2 }, NONE)).toBe(false);
  });

  it('does not come for another hizb, nor once the first is finished', () => {
    expect(isFirstWaterComing({ ...coming, growingHizb: 2, hizbCompleted: 1 }, NONE)).toBe(false);
    expect(isFirstWaterComing({ ...coming, growingHizb: null }, NONE)).toBe(false);
  });

  it('waits for the memory of what was seen', () => {
    expect(isFirstWaterComing(coming, null)).toBe(false);
  });
});

describe('the first goal reached', () => {
  it('is reached when the pages shown cross the goal, once', () => {
    expect(isFirstGoalReached({ before: 4, now: 5, goal: 5 }, NONE)).toBe(true);
    expect(isFirstGoalReached({ before: 0, now: 6, goal: 5 }, NONE)).toBe(true);
    expect(isFirstGoalReached({ before: 4, now: 5, goal: 5 }, { ...NONE, goal: true })).toBe(false);
  });

  it('is not reached before the goal, nor twice in a day, nor without a goal', () => {
    expect(isFirstGoalReached({ before: 3, now: 4, goal: 5 }, NONE)).toBe(false);
    expect(isFirstGoalReached({ before: 5, now: 6, goal: 5 }, NONE)).toBe(false);
    expect(isFirstGoalReached({ before: 0, now: 3, goal: 0 }, NONE)).toBe(false);
    expect(isFirstGoalReached({ before: 4, now: 5, goal: 5 }, null)).toBe(false);
  });
});

describe('what is heard and felt with each moment', () => {
  it('plays the sound of water for the first water and for water that comes back', () => {
    expect(feedbackOfMoment('first-water')).toBe('splash');
    expect(feedbackOfMoment('water-return')).toBe('splash');
  });

  it('celebrates a finished hizb, and keeps the growth’s own sound for a page', () => {
    expect(feedbackOfMoment('hizb-done')).toBe('celebrate');
    expect(feedbackOfMoment('page')).toBe('grow');
  });
});

describe('the words on glass after a moment', () => {
  it('says the first water once, in place of the drop’s word', () => {
    expect(wordsAfterMoment({ isFirstWater: true, isFirstGoal: false, hasElement: true })).toEqual([
      'firstWater',
    ]);
  });

  it('says that nothing more is asked at the first goal, in place of the drop’s word', () => {
    expect(wordsAfterMoment({ isFirstWater: false, isFirstGoal: true, hasElement: true })).toEqual([
      'firstGoal',
    ]);
  });

  it('says both, the water first, when the first page reaches the goal', () => {
    expect(wordsAfterMoment({ isFirstWater: true, isFirstGoal: true, hasElement: true })).toEqual([
      'firstWater',
      'firstGoal',
    ]);
  });

  it('keeps the drop’s word for every other page', () => {
    expect(wordsAfterMoment({ isFirstWater: false, isFirstGoal: false, hasElement: true })).toEqual(
      ['element'],
    );
    expect(
      wordsAfterMoment({ isFirstWater: false, isFirstGoal: false, hasElement: false }),
    ).toEqual([]);
  });
});

describe('what was seen, kept on the device', () => {
  it('reads what the device kept, and nothing from anything else', () => {
    expect(readFirstMoments(null)).toEqual(NONE);
    expect(readFirstMoments('{"water":true}')).toEqual({ water: true, goal: false });
    expect(readFirstMoments('{"water":true,"goal":true}')).toEqual({ water: true, goal: true });
    expect(readFirstMoments('not json')).toEqual(NONE);
    expect(readFirstMoments('[1]')).toEqual(NONE);
    expect(readFirstMoments('{"water":"yes"}')).toEqual(NONE);
  });
});

describe('the two new words, in the three languages', () => {
  it.each([
    ['fr', 'La première eau de ton jardin', 'Rien de plus n’est demandé aujourd’hui'],
    ['en', 'Your garden’s first water', 'Nothing more is asked of you today'],
    ['ar', 'أول ماء في حديقتك', 'لا شيء آخر مطلوب منك اليوم'],
  ] as const)('%s', (language, firstWater, firstGoal) => {
    const drop = resources[language].reader.drop;
    expect(drop.firstWater).toBe(firstWater);
    expect(drop.firstGoal).toBe(firstGoal);
  });
});
