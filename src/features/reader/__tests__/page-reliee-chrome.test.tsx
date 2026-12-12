/**
 * The reader's controls on « la page reliée » (D148, validated mockup `lecteur-v3/mushaf`): back,
 * bookmark and text size as bare glyphs in the head margin of the sheet, no glass, no capsule; at
 * the foot the leather binding that carries the water given today, « Écouter » and « Réciter », its
 * rule of gold, and the page number while the tools step aside.
 */

import { render, screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { fadedColor, readerShapes } from '@/ui';
import { backdropGradients, decorColors, palette } from '@/ui/tokens';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { ReaderBinding, ReaderBottomBar, ReaderTopBar } from '../reader-chrome';

const { mushaf } = readerShapes;

beforeEach(async () => {
  setDeviceConditions({ os: 'android', fontScale: 1 });
  await showLanguage('fr');
});
afterEach(resetDeviceConditions);

function renderHead(isVisible = true, dedication?: string) {
  return render(
    <ReaderTopBar
      surah={2}
      page={3}
      juz={1}
      hizb={1}
      isBookmarked={false}
      isTextSizeOpen={false}
      isVisible={isVisible}
      top={47}
      onBack={jest.fn()}
      onToggleBookmark={jest.fn()}
      onToggleTextSize={jest.fn()}
      dedication={dedication}
    />,
  );
}

describe('the head margin of the sheet', () => {
  it('is the paper of the sheet, set in from the sides like the sheet, under the status bar', async () => {
    await renderHead();
    const head = styleOf(screen.getByTestId('reader-head'));
    const paper = backdropGradients.readerPage.light[0]![1];
    // Solid behind the glyphs, then fading over its last points into the sheets below.
    expect(String(head.backgroundImage)).toContain(
      `${paper} ${((mushaf.headRow - mushaf.headFade) / mushaf.headRow) * 100}%`,
    );
    expect(head.start).toBe(mushaf.sheetSide);
    expect(head.end).toBe(mushaf.sheetSide);
    expect(head.top).toBe(47);
    expect(head.height).toBe(mushaf.headRow);
  });

  it('holds back, bookmark and text size as bare glyphs, 44 points to touch, in the second ink', async () => {
    await renderHead();
    for (const name of ['Retour', 'Marque-page', 'Taille du texte']) {
      const button = screen.getByRole('button', { name });
      expect(Number(styleOf(button).width)).toBeGreaterThanOrEqual(44);
      expect(Number(styleOf(button).height)).toBeGreaterThanOrEqual(44);
      // No capsule: nothing is drawn behind the glyph.
      expect(styleOf(button).backgroundColor).toBeUndefined();
    }
  });

  it('draws no title pill: the band of the sheet names the surah; VoiceOver keeps its heading', async () => {
    await renderHead();
    expect(screen.queryByText('Al-Baqarah')).toBeNull();
    const title = within(screen.getByTestId('reader-header')).getByRole('header');
    expect(title).toHaveProp('accessibilityLabel', 'Al-Baqarah, juz 1, hizb 1, page 3');
  });

  it('still names the person a reading is dedicated to (D59)', async () => {
    await renderHead(true, 'Pour Abdallah');
    expect(screen.getByTestId('reader-dedication')).toHaveTextContent('Pour Abdallah');
  });

  it('steps its glyphs aside with the bars; the paper of the head stays', async () => {
    await renderHead(false);
    const header = screen.getByTestId('reader-header', { includeHiddenElements: true });
    expect(styleOf(header)).toMatchObject({ opacity: 0 });
    expect(screen.getByTestId('reader-head', { includeHiddenElements: true })).toBeTruthy();
  });
});

function renderBinding(isVisible = true) {
  return render(
    <ReaderBinding bottomInset={34} page={3} isVisible={isVisible}>
      <ReaderBottomBar
        isVisible={isVisible}
        todayPages={3}
        goalPages={5}
        onListen={jest.fn()}
        onListenToReciter={jest.fn()}
        isMotionReduced={false}
      />
    </ReaderBinding>,
  );
}

describe('the leather binding', () => {
  it('is a band of leather the full width, from its row down to the foot of the screen', async () => {
    await renderBinding();
    const binding = styleOf(screen.getByTestId('reader-binding'));
    expect(binding.start).toBe(0);
    expect(binding.end).toBe(0);
    expect(binding.bottom).toBe(0);
    expect(binding.paddingBottom).toBe(34);
    expect(binding.backgroundColor).toBe(decorColors.readerLeatherDeep.light);
    expect(String(binding.backgroundImage)).toContain(decorColors.readerLeather.light);
    expect(binding.borderTopWidth).toBe(mushaf.bindingRule);
    expect(styleOf(screen.getByTestId('reader-binding-row')).minHeight).toBe(mushaf.bindingRow);
  });

  it('counts the day in a ring of water, the count inside it, « sur 5 pages » beside it', async () => {
    await renderBinding();
    const today = screen.getByTestId('reader-today');
    expect(today).toHaveProp('accessibilityLabel', 'Arrosage du jour : 3 pages sur 5');
    const ring = within(today).getByTestId('reader-today-ring', { includeHiddenElements: true });
    expect(within(ring).getByText('3', { includeHiddenElements: true })).toBeTruthy();
    expect(within(today).getByText('sur 5 pages', { includeHiddenElements: true })).toBeTruthy();
  });

  it('takes the night ink on the leather, whatever the hour: the leather is dark in both', async () => {
    await renderBinding();
    const words = screen.getByText('sur 5 pages', { includeHiddenElements: true });
    expect(styleOf(words).color).toBe(palette.ink2.dark);
  });

  it('names « Réciter » in gold inside a rule of gold, 44 points to touch (deviation 541)', async () => {
    await renderBinding();
    const recite = screen.getByRole('button', { name: 'Réciter, suivi par l’appli' });
    expect(recite).toHaveTextContent('Réciter');
    const style = styleOf(recite);
    expect(style.borderWidth).toBe(mushaf.reciteRule);
    expect(style.borderColor).toBe(fadedColor(palette.goldInk.dark, mushaf.reciteRuleOpacity));
    expect(style.backgroundColor).toBe(fadedColor(palette.goldInk.dark, mushaf.reciteWash));
    expect(Number(style.minHeight)).toBeGreaterThanOrEqual(44);
    const word = within(recite).getByText('Réciter');
    expect(styleOf(word).color).toBe(palette.goldInk.dark);
  });

  it('names « Écouter » in words beside its headphones, with no capsule', async () => {
    await renderBinding();
    const listen = screen.getByRole('button', { name: 'Écouter un récitant' });
    expect(listen).toHaveTextContent('Écouter');
    expect(styleOf(listen).backgroundColor).toBeUndefined();
    expect(Number(styleOf(listen).minHeight)).toBeGreaterThanOrEqual(44);
  });

  it('keeps the leather and shows the page number while its tools step aside (D91)', async () => {
    await renderBinding(false);
    expect(screen.getByTestId('reader-binding')).toBeTruthy();
    expect(
      styleOf(screen.getByTestId('reader-bottom-bar', { includeHiddenElements: true })),
    ).toMatchObject({ opacity: 0 });
    expect(screen.getByTestId('reader-page-number')).toHaveTextContent('3');
  });

  it('hides the page number while the tools are there: the folio and the band say it', async () => {
    await renderBinding(true);
    expect(screen.queryByTestId('reader-page-number')).toBeNull();
  });

  it('carries anything given to it in its row: the listening bar during a recitation', async () => {
    await render(
      <ReaderBinding bottomInset={34} page={3} isVisible>
        <Text testID="carried">x</Text>
      </ReaderBinding>,
    );
    expect(within(screen.getByTestId('reader-binding-row')).getByTestId('carried')).toBeTruthy();
  });
});
