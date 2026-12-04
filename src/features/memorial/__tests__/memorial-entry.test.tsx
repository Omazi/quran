/**
 * « Pour un défunt » in Proches, under « Ensemble » (owner's decision of 4 December 2026, question
 * 3 of the A-to-Z audit; D109): a reading shared with others sits with the groups, no longer in the
 * Quran tab. One row names it and says where the khatma under way is (« Fatima, 12 juz sur 30 »);
 * the other khatmas already made follow, each opening its own.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { createMemoryStorage } from '@/data/storage/memory-storage';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { colorValuesFor } from '@/ui';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  touchTargetHeight,
} from '@/ui/test-support/environment';

import { MemorialTogether } from '../memorial-entry';
import {
  createMemorialStore,
  replaceSharedMemorialStore,
  type MemorialStore,
} from '../memorial-store';

jest.mock('@/features/friends', () => ({ useSelfDisplayName: () => null }));

let store: MemorialStore;

beforeEach(async () => {
  await showLanguage('fr');
  store = createMemorialStore(createMemoryStorage());
  replaceSharedMemorialStore(store);
});
afterEach(resetDeviceConditions);
afterAll(() => replaceSharedMemorialStore(null));

function createKhatma(name: string) {
  return store.create({
    deceasedName: name,
    gender: 'female',
    self: { id: 'self-0', name: 'Moi' },
    today: parseLocalDate('2026-11-30'),
  });
}

async function settle() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe('« Pour un défunt » under « Ensemble »', () => {
  it('names the feature, opens its presentation before any khatma, and is 44 points to touch', async () => {
    const onStart = jest.fn();
    const onOpen = jest.fn();
    await render(<MemorialTogether onStart={onStart} onOpen={onOpen} />);
    const row = screen.getByRole('button', { name: 'Lire pour un défunt' });
    expect(row).toHaveTextContent('Pour un défunt');
    expect(screen.queryByText(/juz sur 30/)).toBeNull();
    expect(touchTargetHeight(row)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(row);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('says where the khatma under way is, « Fatima, 0 juz sur 30 », and opens it', async () => {
    const khatma = createKhatma('Fatima');
    const onStart = jest.fn();
    const onOpen = jest.fn();
    await render(<MemorialTogether onStart={onStart} onOpen={onOpen} />);
    await settle();
    expect(screen.getByText('Fatima, 0 juz sur 30')).toBeOnTheScreen();
    const row = screen.getByRole('button', { name: 'Lire pour un défunt, Fatima, 0 juz sur 30' });
    await fireEvent.press(row);
    expect(onOpen).toHaveBeenCalledWith(khatma.id);
    expect(onStart).not.toHaveBeenCalled();
    // It is not listed a second time.
    expect(screen.queryByRole('button', { name: 'Khatma pour Fatima, 0 juz sur 30' })).toBeNull();
  });

  it('lists the other khatmas after it, each opening its own', async () => {
    createKhatma('Fatima');
    const second = createKhatma('Ahmed');
    const onOpen = jest.fn();
    await render(<MemorialTogether onStart={jest.fn()} onOpen={onOpen} />);
    await settle();
    const row = screen.getByRole('button', { name: 'Khatma pour Ahmed, 0 juz sur 30' });
    expect(touchTargetHeight(row)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(row);
    expect(onOpen).toHaveBeenCalledWith(second.id);
  });

  it('draws its symbol in ink, not in gold: gold is the reward (audit 53)', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<MemorialTogether onStart={jest.fn()} onOpen={jest.fn()} />);
    const symbol = screen.getByTestId('memorial-together-symbol', { includeHiddenElements: true });
    expect(symbol).toHaveProp('tintColor', colorValuesFor('light').ink);
  });

  it('says it in English and in Arabic, mirrored without a physical side', async () => {
    createKhatma('Fatima');
    await showLanguage('en');
    await render(<MemorialTogether onStart={jest.fn()} onOpen={jest.fn()} />);
    await settle();
    expect(screen.getByText('Fatima, 0 of 30 juz')).toBeOnTheScreen();
    setDeviceConditions({ rightToLeft: true });
    await showLanguage('ar');
    expect(screen.getByText('Fatima، 0 من 30 جزءًا')).toBeOnTheScreen();
    expect(screen.getByText('لمتوفّى')).toBeOnTheScreen();
    expect(directionDependentStyles(screen.getByTestId('memorial-together'))).toEqual([]);
  });
});
