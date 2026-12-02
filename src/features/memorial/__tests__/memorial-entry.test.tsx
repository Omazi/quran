/**
 * « Pour un défunt » in the Quran tab (refonte 10.1; owner, answer 8): a shortcut beside
 * « Reconnaître » and « Mémoriser », no more big card; the khatmas already made stay listed.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { createMemoryStorage } from '@/data/storage/memory-storage';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { pieceSizes, radius } from '@/ui';
import {
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
  touchTargetHeight,
} from '@/ui/test-support/environment';
import { palette } from '@/ui/tokens';

import { MemorialEntry, MemorialShortcut } from '../memorial-entry';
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

describe('the shortcut « Pour un défunt »', () => {
  it('names the feature, opens its presentation, and is 44 points to touch', async () => {
    const onStart = jest.fn();
    await render(<MemorialShortcut onStart={onStart} />);
    const shortcut = screen.getByRole('button', { name: 'Lire pour un défunt' });
    expect(shortcut).toHaveTextContent('Pour un défunt');
    expect(touchTargetHeight(shortcut)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(shortcut);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('sits on a wash of gold, the gold of remembrance, never a filled button', async () => {
    setDeviceConditions({ os: 'android' });
    await render(<MemorialShortcut onStart={jest.fn()} />);
    const tile = screen.getByTestId('memorial-entry-start-tile', { includeHiddenElements: true });
    expect(styleOf(tile)).toMatchObject({
      width: pieceSizes.shortcutTile,
      height: pieceSizes.shortcutTile,
      borderRadius: radius.s,
    });
    const wash = screen.getByTestId('memorial-entry-start-wash', { includeHiddenElements: true });
    expect(styleOf(wash)).toMatchObject({
      backgroundColor: palette.goldLine.light,
      opacity: pieceSizes.shortcutGoldWash,
    });
  });

  it('says nothing more before a khatma is under way', async () => {
    await render(<MemorialShortcut onStart={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Lire pour un défunt' })).toBeOnTheScreen();
    expect(screen.queryByText(/juz sur 30/)).toBeNull();
  });

  it('says where the khatma under way is, « Fatima, 0 juz sur 30 », for VoiceOver too', async () => {
    store.create({
      deceasedName: 'Fatima',
      gender: 'female',
      self: { id: 'self-0', name: 'Moi' },
      today: parseLocalDate('2026-11-30'),
    });
    await render(<MemorialShortcut onStart={jest.fn()} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('Fatima, 0 juz sur 30')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Lire pour un défunt, Fatima, 0 juz sur 30' }),
    ).toBeOnTheScreen();
  });

  it('says it in English and in Arabic', async () => {
    store.create({
      deceasedName: 'Fatima',
      gender: 'female',
      self: { id: 'self-0', name: 'Moi' },
      today: parseLocalDate('2026-11-30'),
    });
    await showLanguage('en');
    await render(<MemorialShortcut onStart={jest.fn()} />);
    expect(screen.getByText('Fatima, 0 of 30 juz')).toBeOnTheScreen();
    await showLanguage('ar');
    expect(screen.getByText('Fatima، 0 من 30 جزءًا')).toBeOnTheScreen();
  });

  it('is named in Arabic too', async () => {
    await showLanguage('ar');
    await render(<MemorialShortcut onStart={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'القراءة لمتوفّى' })).toHaveTextContent('لمتوفّى');
  });
});

describe('the khatmas already made', () => {
  it('shows nothing before the first one', async () => {
    await render(<MemorialEntry onOpen={jest.fn()} />);
    expect(screen.queryByTestId('memorial-entry')).toBeNull();
  });

  it('lists each khatma under « En mémoire », and opens it', async () => {
    const khatma = store.create({
      deceasedName: 'Fatima',
      gender: 'female',
      self: { id: 'self-0', name: 'Moi' },
      today: parseLocalDate('2026-11-30'),
    });
    const onOpen = jest.fn();
    await render(<MemorialEntry onOpen={onOpen} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('header', { name: 'En mémoire' })).toBeOnTheScreen();
    const row = screen.getByRole('button', { name: 'Khatma pour Fatima, 0 juz sur 30' });
    expect(touchTargetHeight(row)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(row);
    expect(onOpen).toHaveBeenCalledWith(khatma.id);
  });
});
