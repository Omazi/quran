/**
 * « La page reliée » (D148, validated mockup `lecteur-v3/mushaf`, `A-page-reliee.jpg`): each page
 * of the mushaf is a sheet of ivory on the surround, framed by a jadwal of gold, crowned by an
 * illuminated band that names its surah, its folio under the frame and its gilt edge beside it.
 * The verses inside are the same text, untouched.
 */

import { render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { quranRepository } from '@/data/quran';
import type { VerseRef } from '@/domain/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { readerShapes } from '@/ui';
import { backdropGradients, palette } from '@/ui/tokens';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { PageSectionView } from '../page-section-view';

const { mushaf } = readerShapes;
let texts: Map<string, string>;

beforeAll(async () => {
  texts = new Map();
  for (const surah of [1, 2, 112, 113, 114]) {
    for (const verse of await quranRepository.getSurahVerses(surah)) {
      texts.set(verse.key, verse.text);
    }
  }
});

beforeEach(() => setDeviceConditions({ os: 'ios', scheme: 'light' }));
afterEach(resetDeviceConditions);

const textOf = (ref: VerseRef) => texts.get(`${ref.surah}:${ref.verse}`) ?? '';

async function renderPage(page: number) {
  await render(
    <PageSectionView
      page={page}
      script="uthmani"
      textScale={1}
      textOf={textOf}
      onTap={jest.fn()}
      onSegmentLayout={jest.fn()}
      onParagraphLayout={jest.fn()}
      lookOfVerse={null}
      phonetics={null}
    />,
  );
}

describe('a sheet of the mushaf (page 3)', () => {
  beforeAll(async () => {
    await showLanguage('fr');
  });

  it('is a sheet of ivory set in from the sides, from its head to its foot', async () => {
    await renderPage(3);
    const sheet = styleOf(screen.getByTestId('sheet-3'));
    const [head, foot] = [
      backdropGradients.readerPage.light[0]![1],
      backdropGradients.readerPage.light[1]![1],
    ];
    expect(sheet.backgroundColor).toBe(foot);
    expect(String(sheet.backgroundImage)).toContain(head);
    expect(sheet.paddingHorizontal).toBe(mushaf.sheetMargin);
    expect(styleOf(screen.getByTestId('sheet-row-3')).marginHorizontal).toBe(mushaf.sheetSide);
  });

  it('frames its text in a jadwal of gold, an inner rule and four thickened corners', async () => {
    await renderPage(3);
    const jadwal = styleOf(screen.getByTestId('jadwal-3'));
    expect(jadwal.borderWidth).toBe(mushaf.jadwalRule);
    expect(jadwal.borderColor).toBe(palette.goldLine.light);
    const inner = styleOf(screen.getByTestId('jadwal-3-inner'));
    expect(inner.borderWidth).toBe(mushaf.jadwalInnerRule);
    expect(inner.opacity).toBe(mushaf.jadwalInnerOpacity);
    for (const corner of ['top-start', 'top-end', 'bottom-start', 'bottom-end']) {
      const style = styleOf(screen.getByTestId(`jadwal-3-corner-${corner}`));
      expect(style.width).toBe(mushaf.jadwalCorner);
      expect(style.height).toBe(mushaf.jadwalCorner);
    }
  });

  it('crowns it with the band of its surah, the running head « البقرة »', async () => {
    await renderPage(3);
    const band = screen.getByTestId('band-3');
    expect(within(band).getByText('البقرة', { includeHiddenElements: true })).toBeTruthy();
    expect(styleOf(band).borderBottomWidth).toBe(mushaf.bandRule);
    expect(styleOf(band).minHeight).toBe(mushaf.bandHeight);
    // A running head, not a heading: VoiceOver hears the page in its folio.
    expect(band.props.accessible).not.toBe(true);
  });

  it('writes its folio under the frame, the surah and the page, in small capitals', async () => {
    await renderPage(3);
    const folio = screen.getByTestId('folio-3');
    expect(folio.props.accessibilityLabel).toBe('Fin de la page 3');
    const name = within(folio).getByText('Al-Baqarah');
    expect(styleOf(name).textTransform).toBe('uppercase');
    expect(within(folio).getByText('page 3')).toBeTruthy();
    expect(styleOf(folio).marginTop).toBe(mushaf.folioGap);
  });

  it('carries its gilt edge on the leading side, outside the sheet, in place of the water thread', async () => {
    await renderPage(3);
    const edge = styleOf(screen.getByTestId('sheet-edge-3', { includeHiddenElements: true }));
    expect(edge.width).toBe(mushaf.edgeWidth);
    expect(edge.start).toBe(-(mushaf.edgeWidth + mushaf.edgeGap));
    expect(screen.queryByTestId('page-thread-3')).toBeNull();
  });

  it('leaves the gap of the surround under it, with the shadow it casts', async () => {
    await renderPage(3);
    expect(styleOf(screen.getByTestId('page-section-3')).paddingBottom).toBe(mushaf.sheetGap);
    const fall = styleOf(screen.getByTestId('sheet-shadow-3'));
    expect(fall.height).toBe(mushaf.sheetShadowFall);
    expect(String(fall.backgroundImage)).toContain('linear-gradient');
  });

  it('mirrors in Arabic: the sheet follows the interface, its text stays right to left', async () => {
    await renderPage(3);
    // No forced direction: React Native mirrors `start` and the rows in Arabic by itself.
    expect(StyleSheet.flatten(screen.getByTestId('page-section-3').props.style).direction).toBe(
      undefined,
    );
  });
});

describe('a sheet where a surah opens', () => {
  beforeAll(async () => {
    await showLanguage('fr');
  });

  it('opens Al-Baqarah in its band: the band is the surah’s header, with no second frame', async () => {
    await renderPage(2);
    const band = screen.getByTestId('band-2');
    const header = within(band).getByTestId('surah-header-2');
    expect(header.props.accessibilityRole).toBe('header');
    expect(within(band).getByText('سورة البقرة')).toBeTruthy();
    expect(screen.getAllByTestId('surah-header-2')).toHaveLength(1);
  });

  it('opens the surahs that begin lower on the page in a band of the same family (page 604)', async () => {
    await renderPage(604);
    expect(within(screen.getByTestId('band-604')).getByText('سورة الإخلاص')).toBeTruthy();
    for (const surah of [113, 114]) {
      const header = screen.getByTestId(`surah-header-${surah}`);
      expect(header.props.accessibilityRole).toBe('header');
      expect(styleOf(screen.getByTestId(`surah-band-${surah}`)).borderTopWidth).toBe(
        mushaf.bandRule,
      );
    }
  });
});
