/**
 * "Lire depuis le verset 10" (D56): the reader opens on the page of the verse with that verse at
 * the reading line, once, without gliding; a verse that starts its page opens the page at its top.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { FlatList } from 'react-native';

import type { VerseRef } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { forgetReadingProgress } from '../reading-memory';
import { ReaderScreen } from '../reader-screen';
import { useReader } from '../use-reader';
import { useRecitationFollow } from '../use-recitation-follow';
import { useScriptTexts } from '../use-script-texts';

jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const clock = () => new Date('2026-11-24T10:00:00');

function Reader({ page, landingVerse }: { page: number; landingVerse: VerseRef | null }) {
  const { model, actions } = useReader(page, { monotonicClock: () => 0, clock });
  const texts = useScriptTexts(model.script);
  const follow = useRecitationFollow({
    createEngine: () => {
      throw new Error('no microphone in this test');
    },
    uthmaniTextOf: null,
    onPagesFollowed: actions.countPagesReadAloud,
    autoStartFrom: null,
  });
  return (
    <ReaderScreen
      model={model}
      actions={actions}
      fontStatus="ready"
      texts={texts}
      openContents={jest.fn()}
      close={jest.fn()}
      follow={follow}
      landingVerse={landingVerse}
    />
  );
}

async function openReader(page: number, landingVerse: VerseRef | null) {
  await render(
    <AppStoreProvider store={createTestAppStore()}>
      <Reader page={page} landingVerse={landingVerse} />
    </AppStoreProvider>,
  );
  await waitFor(() => expect(screen.getByTestId(`page-section-${page}`)).toBeOnTheScreen());
}

/** The layout a phone would give page 294: the page, its segment, its paragraph, the scroll. */
async function layOutPage294() {
  for (const [testID, height] of [
    ['page-cell-294', 2000],
    ['page-294-segment-0', 2000],
    ['verses-18-5-box', 1960],
    ['reader-scroll', 600],
  ] as const) {
    await fireEvent(screen.getByTestId(testID), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height } },
    });
  }
}

beforeEach(async () => {
  forgetReadingProgress();
  setDeviceConditions();
  await showLanguage('fr');
});
afterEach(resetDeviceConditions);

describe('the reader opened at a verse', () => {
  it('brings the verse to the reading line once its page is measured, without gliding', async () => {
    const scrollTo = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await openReader(294, { surah: 18, verse: 10 });
    await layOutPage294();
    await waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({ offset: expect.any(Number), animated: false }),
    );
    const offset = scrollTo.mock.calls[0]![0].offset;
    expect(offset).toBeGreaterThan(0);
    scrollTo.mockRestore();
  });

  it('lands once: a later layout does not pull the page back', async () => {
    const scrollTo = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await openReader(294, { surah: 18, verse: 10 });
    await layOutPage294();
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));
    await layOutPage294();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    scrollTo.mockRestore();
  });

  it('opens at the top of the page without a verse', async () => {
    const scrollTo = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await openReader(294, null);
    await layOutPage294();
    expect(scrollTo).not.toHaveBeenCalled();
    scrollTo.mockRestore();
  });
});
