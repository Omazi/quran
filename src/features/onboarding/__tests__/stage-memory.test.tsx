/**
 * What the first launch's stage holds in memory (docs/DECISIONS.md, D57). The owner's iPhone 13
 * closed on the introduction around its fifth page (TestFlight of 16b908f, no JavaScript error).
 * The stage draws pictures only (no GL, owner's decision): every garden picture of the
 * introduction is 828 × 577 since D66 (1170 × 816 before), about 1.9 MB once decoded, so the
 * pictures mounted around the page shown are its memory.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { Image } from 'expo-image';
import { Platform } from 'react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { INTRO_PICTURE_BYTES } from '../intro-pictures';
import { OnboardingScreen } from '../onboarding-screen';
import { ONBOARDING_PAGES, STORY_PAGES, REPLAY } from '../pages';
import { firstDropPictures, holdsFirstDropPieces } from '../stage/first-drop-layers';
import { DECODES_AHEAD, mountedGardenPictures } from '../stage/garden-stage';
import { storyStops } from '../story-track';
import { useOnboarding } from '../use-onboarding';

/** Decoded bytes of one garden picture of the introduction (828 × 577 × 4, D66). */
const PICTURE_BYTES = INTRO_PICTURE_BYTES;
/**
 * The most garden pictures mounted at once on a page one rests on: 17 (about 32 MB; 65 MB before
 * D66), on the second page, where hizb 8, 20, 30 and 40 are all within two story pages. More
 * would be a change of the stage's memory to measure on a phone first. Flicked forwards before
 * the scene arrives, a walk can mount the whole growing garden, 21: fast-flick-stress.test.tsx.
 */
const MAX_MOUNTED_PICTURES = 17;

const gardens = STORY_PAGES.map((page) => page.garden);
const restingStoryPages = storyStops(ONBOARDING_PAGES).map((stop) => Math.round(stop));

describe('the pictures the garden keeps mounted', () => {
  it(`never more than ${MAX_MOUNTED_PICTURES} on a page one rests on (≈ ${Math.round((MAX_MOUNTED_PICTURES * PICTURE_BYTES) / 1e6)} MB)`, () => {
    const counts = restingStoryPages.map((story) => mountedGardenPictures(gardens, story).size);
    expect(Math.max(...counts)).toBeLessThanOrEqual(MAX_MOUNTED_PICTURES);
  });

  it('nor while the scene walks from a page to the next, forwards or back (story-clock.ts)', () => {
    const counts = restingStoryPages
      .slice(1)
      .map((story, k) => mountedGardenPictures(gardens, restingStoryPages[k] ?? 0, story).size);
    expect(Math.max(...counts)).toBeLessThanOrEqual(MAX_MOUNTED_PICTURES);
  });
});

describe('the first drop adds one picture to the first page, for the time of its moment (D61)', () => {
  const firstPage = mountedGardenPictures(gardens, restingStoryPages[0] ?? 0);

  it('is the complete garden of the mirage, one picture of the stage’s own set, and no GL', () => {
    expect(firstDropPictures()).toHaveLength(1);
    // The same file as the complete garden of the third page: nothing new is shipped.
    const complete = mountedGardenPictures(gardens, restingStoryPages[2] ?? 0);
    expect(complete.has(firstDropPictures()[0] ?? -1)).toBe(true);
  });

  it('keeps the first page far under the most the stage ever holds: 6 pictures, about 11 MB', () => {
    const whilePlaying = new Set([...firstPage, ...firstDropPictures()]);
    expect(whilePlaying.size).toBe(firstPage.size + 1);
    expect(whilePlaying.size).toBeLessThanOrEqual(6);
    expect((whilePlaying.size * PICTURE_BYTES) / 1e6).toBeLessThan(12);
    expect(whilePlaying.size).toBeLessThan(MAX_MOUNTED_PICTURES);
  });

  it('lets the picture go once the moment is over, and never mounts it on another opening', () => {
    expect(holdsFirstDropPieces({ plays: true, phase: 'waiting' })).toBe(true);
    expect(holdsFirstDropPieces({ plays: true, phase: 'playing' })).toBe(true);
    expect(holdsFirstDropPieces({ plays: true, phase: 'resolving' })).toBe(true);
    expect(holdsFirstDropPieces({ plays: true, phase: 'done' })).toBe(false);
    expect(holdsFirstDropPieces({ plays: false, phase: 'absent' })).toBe(false);
  });

  it('mounts the mirage on the first page only while it plays, and on no other page', async () => {
    const fatiha = await quranRepository.getPage(1);
    const notifications: NotificationPermissions = {
      getStatus: async () => 'granted',
      request: async () => 'granted',
    };
    function Flow({ page }: { page: number }) {
      const { model, actions } = useOnboarding({
        // The eleven pages (Réglages › Revoir la présentation): this test walks them.
        introduction: REPLAY,
        notifications,
        onFinished: () => undefined,
        initialPageIndex: page,
        today: parseLocalDate('2026-11-25'),
      });
      return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
    }
    for (const page of [0, 1, 2]) {
      await renderWithStore(<Flow page={page} />, {
        settings: { onboardingCompleted: false },
      });
      await fireEvent(screen.getByTestId('onboarding'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
      });
      const mirage = screen.queryByTestId('first-drop-mirage', { includeHiddenElements: true });
      expect(mirage !== null).toBe(page === 0);
      await screen.unmount();
    }
    await resetDeviceConditions();
  });
});

describe('decoding ahead on iOS (D57)', () => {
  const TODAY = parseLocalDate('2026-11-25');
  const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
  let fatiha: MushafPage;
  const original = (Image as { loadAsync?: unknown }).loadAsync;
  const loadAsync = jest.fn(() => new Promise(() => undefined));

  beforeAll(async () => {
    fatiha = await quranRepository.getPage(1);
  });
  beforeEach(() => {
    loadAsync.mockClear();
    (Image as { loadAsync?: unknown }).loadAsync = loadAsync;
  });
  afterEach(async () => {
    (Image as { loadAsync?: unknown }).loadAsync = original;
    await resetDeviceConditions();
  });

  function Flow({ page }: { page: number }) {
    const notifications: NotificationPermissions = {
      getStatus: async () => 'granted',
      request: async () => 'granted',
    };
    const { model, actions } = useOnboarding({
      // The eleven pages (Réglages › Revoir la présentation): this test walks them.
      introduction: REPLAY,
      notifications,
      onFinished: () => undefined,
      initialPageIndex: page,
      today: TODAY,
    });
    return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
  }

  it('is off on iOS: expo-image decodes a copy that the views never show', () => {
    expect(Platform.OS).toBe('ios');
    expect(DECODES_AHEAD).toBe(false);
  });

  it.each([0, 1, 2, 3, 4, 5])(
    'the stage asks expo-image for no copy decoded ahead on page %i',
    async (page) => {
      await renderWithStore(<Flow page={page} />, { settings: { onboardingCompleted: false } });
      await fireEvent(screen.getByTestId('onboarding'), 'layout', {
        nativeEvent: { layout: WINDOW },
      });
      expect(
        screen.getByTestId('onboarding-garden', { includeHiddenElements: true }),
      ).toBeOnTheScreen();
      expect(loadAsync).not.toHaveBeenCalled();
    },
  );
});
