import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { LICENCE_NOTICES } from '../licence-notices.generated';
import { LicencesScreen } from '../licences-screen';

// The project compiles without Node's type definitions: the two functions needed are typed here.
const { execFileSync } = jest.requireActual<{
  execFileSync: (file: string, args: string[], options: { cwd: string; stdio: 'pipe' }) => unknown;
}>('node:child_process');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

const ROOT = resolve(expect.getState().testPath ?? '', '../../../../..');

// Audit of 27 November 2026, L3 and L4: the app had no page of notices, and NOTICE.txt still
// described the tiny voice model.
describe('the notices shipped in the app', () => {
  it('are generated from NOTICE.txt and the notices of the data, and are up to date', () => {
    expect(() =>
      execFileSync('node', ['tools/licences/build.mjs', '--verify'], {
        cwd: ROOT,
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  it('hold the notices of the packages, the Quran data, the fonts, the garden and the sounds', () => {
    expect(LICENCE_NOTICES.map((notice) => notice.source)).toEqual(
      expect.arrayContaining([
        'NOTICE.txt',
        'assets/data/NOTICE.txt',
        'assets/fonts/NOTICE.txt',
        'assets/models/garden/NOTICE.txt',
        'assets/sounds/NOTICE.txt',
        'modules/voice-capture/MODEL-LICENSE.txt',
      ]),
    );
  });

  it('describe the voice model the app ships (base), not the tiny one', () => {
    const all = LICENCE_NOTICES.map((notice) => notice.text).join('\n');
    expect(all).toContain('ggml-quran-base-q5_1.bin');
    expect(all).toContain('tarteel-ai/whisper-base-ar-quran');
    expect(all).not.toMatch(/ggml-quran-tiny|whisper-tiny-ar-quran/);
  });
});

describe('the "Mentions et licences" page', () => {
  it('credits Tanzil and links to tanzil.net, as its terms ask', async () => {
    await showLanguage('fr');
    const openLink = jest.fn();
    await render(<LicencesScreen openLink={openLink} />);
    expect(
      screen.getByText(/^Noms des sourates et index de recherche : Tanzil Project/),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: 'tanzil.net' }));
    expect(openLink).toHaveBeenCalledWith('https://tanzil.net');
  });

  it('names the King Fahd Complex for the Uthmani text, and Amiri Quran for its font (D53)', async () => {
    await showLanguage('fr');
    await render(<LicencesScreen openLink={jest.fn()} />);
    expect(screen.getAllByText(/Complexe du roi Fahd/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Police du texte uthmani : Amiri Quran 1\.003/)).toBeOnTheScreen();
  });

  it('shows every notice under its own heading', async () => {
    await showLanguage('fr');
    await render(<LicencesScreen openLink={jest.fn()} />);
    for (const notice of LICENCE_NOTICES) {
      const section = within(screen.getByTestId(`licence-notice-${notice.id}`));
      // A heading in the language of the app (French here), never the English fallback.
      expect(section.getByRole('header')).not.toHaveTextContent(notice.title);
      expect(section.getByText(notice.text)).toBeOnTheScreen();
    }
  });
});

// Bug 5 of the review of 6 December 2026: in Arabic, the row of the licences began with the
// word of the notifications (« الإشعارات »), the row just above it in the settings.
describe('the name of the page in Arabic', () => {
  it('never takes the word of the notifications', () => {
    const ar = jest.requireActual<{
      licences: { row: string; title: string };
      notifications: { row: string };
    }>('@/i18n/locales/ar/settings.json');
    for (const words of [ar.licences.row, ar.licences.title]) {
      expect(words).not.toContain(ar.notifications.row);
      expect(words).toBe('المصادر والتراخيص');
    }
  });
});
