/**
 * Mémoriser, step 1 « Lire » (D120): the surah as the reader shows it. Each verse ends in the
 * mushaf's mark, the end-of-verse sign with its number (U+06DD), not a bare figure; the basmala
 * opens every surah but Al-Fatiha (whose first verse it is) and At-Tawba, as in the reader.
 */

import { render, screen } from '@testing-library/react-native';

import uthmani from '../../../../assets/data/verses/uthmani.json';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { quranVerseMark } from '@/ui';

import { ReadStep } from '../read-step';
import type { SurahTexts } from '../use-surah-texts';

const U = uthmani as unknown as Record<string, string[]>;
const BASMALA = U['1']?.[0] ?? '';

function textsOf(surah: number, basmala: string | null): SurahTexts {
  return {
    uthmani: { surah, verses: U[String(surah)] ?? [] },
    basmala,
    heardWords: [],
    heardVerses: [],
    elsewhere: [],
  };
}

async function renderStep(surah: number, basmala: string | null) {
  await render(
    <ReadStep
      title="Al-'Asr"
      texts={textsOf(surah, basmala)}
      onDone={jest.fn()}
      onLeave={jest.fn()}
    />,
  );
}

beforeEach(async () => {
  await showLanguage('fr');
});

describe('Mémoriser › Lire', () => {
  it('ends each verse with the mark of the reader, the end-of-verse sign and its number', async () => {
    await renderStep(103, BASMALA);
    for (const verse of [1, 2, 3]) {
      expect(screen.getByText(quranVerseMark(verse), { includeHiddenElements: true })).toBeTruthy();
    }
    // No bare figure for a mark.
    expect(screen.queryByText('١', { includeHiddenElements: true })).toBeNull();
  });

  it('opens with the basmala, exactly as the data gives it, before the first verse', async () => {
    await renderStep(103, BASMALA);
    const basmala = screen.getByTestId('memorize-read-basmala');
    expect(basmala.props.accessibilityLabel).toBe(BASMALA);
    const verses = screen.getByTestId('memorize-read-verses');
    expect(verses.props.accessibilityLabel).not.toContain(BASMALA);
  });

  it.each([1, 9])('has no basmala line in surah %i', async (surah) => {
    await renderStep(surah, null);
    expect(screen.queryByTestId('memorize-read-basmala')).toBeNull();
  });
});
