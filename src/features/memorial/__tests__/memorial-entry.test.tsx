/**
 * « Pour un défunt » in Proches, under « Ensemble » (owner's decision of 4 December 2026, question
 * 3 of the A-to-Z audit; D109, then « Finitions » of D110): a reading shared with others sits with
 * the groups. One row per khatma under way (« Fatima, 12 juz sur 30 »), each opening its own, then
 * « + Nouvelle khatma pour un défunt », which opens the creation: several khatmas live side by
 * side on a phone.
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
  it('says what it is before any khatma, « Lire pour un défunt » and its sentence, 44 points to touch (D114)', async () => {
    const onStart = jest.fn();
    const onCreate = jest.fn();
    await render(<MemorialTogether onStart={onStart} onCreate={onCreate} onOpen={jest.fn()} />);
    const sentence =
      'Une khatma partagée avec ses proches, et un jardin qui grandit à chaque page.';
    const row = screen.getByRole('button', { name: `Lire pour un défunt, ${sentence}` });
    expect(screen.getByText('Lire pour un défunt')).toBeOnTheScreen();
    expect(screen.getByText(sentence)).toBeOnTheScreen();
    expect(screen.queryByText('Nouvelle khatma pour un défunt')).toBeNull();
    expect(screen.queryByText(/juz sur 30/)).toBeNull();
    expect(touchTargetHeight(row)).toBeGreaterThanOrEqual(44);
    // Nothing made yet: the presentation comes first.
    await fireEvent.press(row);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('draws the sentence in full at any text size, not cut', async () => {
    await render(<MemorialTogether onStart={jest.fn()} onCreate={jest.fn()} onOpen={jest.fn()} />);
    const sentence = screen.getByText(/^Une khatma partagée/);
    expect(sentence.props.numberOfLines).toBeUndefined();
  });

  it('says it in English and in Arabic before any khatma', async () => {
    await showLanguage('en');
    await render(<MemorialTogether onStart={jest.fn()} onCreate={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText('Read for someone who has passed')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'A khatma shared with their family, and a garden that grows with every page.',
      ),
    ).toBeOnTheScreen();
    setDeviceConditions({ rightToLeft: true });
    await showLanguage('ar');
    expect(screen.getByText('القراءة لمتوفّى')).toBeOnTheScreen();
    expect(screen.getByText('ختمة يتقاسمها أهله، وحديقة تنمو مع كل صفحة.')).toBeOnTheScreen();
    expect(directionDependentStyles(screen.getByTestId('memorial-together'))).toEqual([]);
  });

  it('keeps its symbol in ink before any khatma: the gold of the mockup went with audit 53 (D109)', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<MemorialTogether onStart={jest.fn()} onCreate={jest.fn()} onOpen={jest.fn()} />);
    const symbol = screen.getByTestId('memorial-together-start-symbol', {
      includeHiddenElements: true,
    });
    expect(symbol).toHaveProp('tintColor', colorValuesFor('light').ink);
  });

  it('says where each khatma under way is, « Fatima, 0 juz sur 30 », and opens it', async () => {
    const khatma = createKhatma('Fatima');
    const onOpen = jest.fn();
    await render(<MemorialTogether onStart={jest.fn()} onCreate={jest.fn()} onOpen={onOpen} />);
    await settle();
    expect(screen.getByText('Fatima, 0 juz sur 30')).toBeOnTheScreen();
    const row = screen.getByRole('button', { name: 'Khatma pour Fatima, 0 juz sur 30' });
    expect(touchTargetHeight(row)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(row);
    expect(onOpen).toHaveBeenCalledWith(khatma.id);
  });

  it('gives each khatma under way its own row, then « Nouvelle khatma » last, which opens the creation', async () => {
    const first = createKhatma('Fatima');
    const second = createKhatma('Ahmed');
    const onStart = jest.fn();
    const onCreate = jest.fn();
    const onOpen = jest.fn();
    await render(<MemorialTogether onStart={onStart} onCreate={onCreate} onOpen={onOpen} />);
    await settle();
    const names = screen
      .getAllByRole('button')
      .map((button) => button.props.accessibilityLabel as string);
    expect(names).toEqual([
      'Khatma pour Fatima, 0 juz sur 30',
      'Khatma pour Ahmed, 0 juz sur 30',
      'Nouvelle khatma pour un défunt',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Khatma pour Ahmed, 0 juz sur 30' }));
    expect(onOpen).toHaveBeenLastCalledWith(second.id);
    await fireEvent.press(screen.getByRole('button', { name: 'Khatma pour Fatima, 0 juz sur 30' }));
    expect(onOpen).toHaveBeenLastCalledWith(first.id);
    // A khatma already exists: the new one opens the creation, not the presentation again.
    await fireEvent.press(screen.getByRole('button', { name: 'Nouvelle khatma pour un défunt' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('draws its symbols in ink, not in gold: gold is the reward (audit 53)', async () => {
    setDeviceConditions({ os: 'android' });
    createKhatma('Fatima');
    await render(<MemorialTogether onStart={jest.fn()} onCreate={jest.fn()} onOpen={jest.fn()} />);
    await settle();
    for (const id of ['memorial-together-symbol', 'memorial-together-new-symbol']) {
      const symbol = screen.getByTestId(id, { includeHiddenElements: true });
      expect(symbol).toHaveProp('tintColor', colorValuesFor('light').ink);
    }
  });

  it('says it in English and in Arabic, mirrored without a physical side', async () => {
    createKhatma('Fatima');
    await showLanguage('en');
    await render(<MemorialTogether onStart={jest.fn()} onCreate={jest.fn()} onOpen={jest.fn()} />);
    await settle();
    expect(screen.getByText('Fatima, 0 of 30 juz')).toBeOnTheScreen();
    expect(screen.getByText('New khatma for the Departed')).toBeOnTheScreen();
    setDeviceConditions({ rightToLeft: true });
    await showLanguage('ar');
    expect(screen.getByText('Fatima، 0 من 30 جزءًا')).toBeOnTheScreen();
    expect(screen.getByText('ختمة جديدة لمتوفّى')).toBeOnTheScreen();
    expect(directionDependentStyles(screen.getByTestId('memorial-together'))).toEqual([]);
  });
});
