/**
 * The reader opened from a khatma (« Lire ma part »): its title pill names the person in place of
 * the page (mockup `16-lecteur-dedie`), and VoiceOver hears it with the title.
 */
import { render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { ReaderTopBar } from '@/features/reader/reader-chrome';

const BAR = {
  surah: 36,
  page: 440,
  juz: 22,
  hizb: 44,
  isBookmarked: false,
  isTextSizeOpen: false,
  isVisible: true,
  top: 0,
  onBack: () => undefined,
  onToggleBookmark: () => undefined,
  onToggleTextSize: () => undefined,
};

beforeEach(async () => {
  await showLanguage('fr');
});

it('says « Pour Abdallah » under the surah of a dedicated reading', async () => {
  await render(<ReaderTopBar {...BAR} dedication="Pour Abdallah" />);
  expect(screen.getByTestId('reader-dedication')).toBeOnTheScreen();
  expect(screen.getByText('Pour Abdallah')).toBeOnTheScreen();
  expect(screen.queryByText('page 440')).toBeNull();
});

it('keeps the page of an ordinary reading', async () => {
  await render(<ReaderTopBar {...BAR} />);
  expect(screen.queryByTestId('reader-dedication')).toBeNull();
});
