/**
 * What the first launch's stage holds in memory (docs/DECISIONS.md, D57). The owner's iPhone 13
 * closed on the introduction around its fifth page (TestFlight of 16b908f, no JavaScript error).
 * The stage draws pictures only (no GL, owner's decision): every garden picture is 1170 × 816,
 * about 3.8 MB once decoded, so the pictures mounted around the page shown are its memory.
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

import { OnboardingScreen } from '../onboarding-screen';
import { ONBOARDING_PAGES, STORY_PAGES } from '../pages';
import { DECODES_AHEAD, mountedGardenPictures } from '../stage/garden-stage';
import { storyStops } from '../story-track';
import { useOnboarding } from '../use-onboarding';

/** Decoded bytes of one garden picture (1170 × 816 × 4). */
const PICTURE_BYTES = 1170 * 816 * 4;
/**
 * The most garden pictures mounted at once on a page one rests on: 17 (about 65 MB), on the
 * second page, where hizb 8, 20, 30 and 40 are all within two story pages. More would be a change
 * of the stage's memory to measure on a phone first.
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
