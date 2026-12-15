import { renderHook } from '@testing-library/react-native';

import { prefetchGardenModels } from '@/data/garden-art';
import type { Progression } from '@/domain/levels';

import { levelsToFetchAhead, usePrefetchGardens } from '../prefetch-gardens';

jest.mock('@/data/garden-art', () => ({
  ...jest.requireActual<object>('@/data/garden-art'),
  prefetchGardenModels: jest.fn(),
}));

function at(level: number, hizbCompleted: number): Progression {
  return {
    completed: [],
    currentKhatm: level,
    level,
    styleId: 'fountain-courtyard',
    hasStarted: true,
    hizbCompleted,
    maxLevel: 7,
  };
}

describe('levelsToFetchAhead (D162)', () => {
  it('fetches the next garden in the last part of a khatma, not before', () => {
    expect(levelsToFetchAhead(at(1, 49))).toEqual([]);
    expect(levelsToFetchAhead(at(1, 50))).toEqual([2]);
    expect(levelsToFetchAhead(at(2, 59))).toEqual([3]);
  });

  it('fetches nothing past the last garden, which stays (D46)', () => {
    expect(levelsToFetchAhead(at(7, 59))).toEqual([]);
    expect(levelsToFetchAhead(null)).toEqual([]);
  });
});

describe('usePrefetchGardens', () => {
  it('asks once for the same levels, whatever the renders', async () => {
    const { rerender } = await renderHook(
      ({ levels }: { levels: number[] }) => usePrefetchGardens(levels),
      {
        initialProps: { levels: [3, 2] },
      },
    );
    await rerender({ levels: [3, 2] });
    await rerender({ levels: [2, 3] });
    expect(jest.mocked(prefetchGardenModels).mock.calls).toEqual([[[2, 3]]]);
  });
});
