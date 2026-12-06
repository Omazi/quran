/**
 * « Tu lis l'arabe ? » over the page (D120, bugs of TestFlight 20261206.291):
 * - its three answers sit on a white card over the cream sheet, as in the validated mockup
 *   (`decouverte-tu-lis-l-arabe-fr.jpg`: `.asheet` of strong glass, `.opts` of `--card` with its
 *   shadow); they were on a white veil over a white sheet, unseen (#FFFEFC on #FFFDF8);
 * - its last line names the menu by the title the person reads on the screen, « Affichage », not
 *   by a drawing that is « AA » on an iPhone and « Tт » on Android.
 */

import { render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { elevation, palette } from '@/ui/tokens';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { ReadsArabicSheet } from '../reads-arabic-sheet';

afterEach(async () => {
  await resetDeviceConditions();
  await showLanguage('fr');
});

async function renderSheet() {
  await render(<ReadsArabicSheet chosen={null} onChoose={jest.fn()} onClose={jest.fn()} />);
}

describe('« Tu lis l’arabe ? » over the page', () => {
  it.each(['light', 'dark'] as const)(
    'lays the three answers on a card over the paper of the sheet (%s)',
    async (scheme) => {
      setDeviceConditions({ os: 'android', scheme });
      await showLanguage('fr');
      await renderSheet();
      expect(styleOf(screen.getByTestId('reader-reads-arabic')).backgroundColor).toBe(
        palette.paper[scheme],
      );
      const list = screen.getByTestId('reader-reads-arabic-answers');
      expect(list.props.accessibilityRole).toBe('radiogroup');
      expect(styleOf(list).backgroundColor).toBe(palette.card[scheme]);
      expect(styleOf(list).boxShadow).toBe(elevation.card[scheme]);
    },
  );

  it.each([
    ['fr', 'Tu pourras changer à tout moment : menu Affichage, en haut du lecteur, ou Réglages.'],
    ['en', 'You can change this any time: the Display menu at the top of the reader, or Settings.'],
    ['ar', 'يمكنك التغيير متى شئت: قائمة العرض أعلى القارئ، أو الإعدادات.'],
  ] as const)(
    'names the menu by the title it shows, never by its symbol (%s)',
    async (language, sentence) => {
      const i18n = await showLanguage(language);
      await renderSheet();
      expect(screen.getByText(sentence)).toBeOnTheScreen();
      // The title the panel shows when its button is touched.
      expect(sentence).toContain(i18n.t('reader:display.title'));
      expect(sentence).not.toMatch(/Tт|AA|Aa/);
    },
  );
});
