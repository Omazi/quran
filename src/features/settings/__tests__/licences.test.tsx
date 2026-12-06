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
        // The public part of assets/data/NOTICE.txt, which tools/quran-data generates (D121).
        'tools/licences/public/quran-data.txt',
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

// Bug 3 of the review of 6 December 2026: the page copied the notice files whole, working notes
// included (« Raised to the owner », « no CocoaPods on this machine », paths, decisions). It shows
// only what a licence asks to show: the work, its author, its licence (and its text when asked),
// its source, and the changes made to a work under CC BY. Never a working note (D121).
describe('what the page shows of the notices', () => {
  const all = LICENCE_NOTICES.map((notice) => notice.text).join('\n');

  it.each([
    ['a decision number', /\bD\d{1,3}\b/],
    ['a path of the repository', /\b(src|tools|docs|modules|assets|targets|dist)\/[\w.-]/],
    ['node_modules', /node_modules/],
    ['a notice file', /NOTICE(-quranlab)?\.txt/],
    // « the copyright owner » is the Apache licence's own wording.
    ['the owner', /(?<!copyright )\bowner\b/i],
    ['the machine of the project', /this machine|the machine that/i],
    // « furnished to do so » is the MIT licence's own wording.
    ['a task to do', /\bto do\b(?! so)|\bto check\b|not read here|raised to/i],
    ['a command', /`|npm (install|pack)|npx /],
    ['a mirror or a checksum', /\bmirror\b|SHA-(1|256)|commit [0-9a-f]{7}/i],
    ['a branch or a workflow', /\bbranch\b|\bworkflow\b/i],
  ])('never shows %s', (_what, note) => {
    expect(all).not.toMatch(note);
  });

  it.each([
    // MIT: the copyright and the permission notice.
    'Permission is hereby granted, free of charge',
    'Copyright (c) 2026 Mohamad Hajj Rabee',
    'Copyright (c) 2020 Quran-Center',
    'Copyright (c) 2023-2026 The ggml authors',
    'Jeffrey Quesnelle and Bowen Peng',
    // BSD 3-Clause: its notice in a binary.
    'Copyright 2008 Fair Oaks Labs, Inc.',
    'Redistribution and use in source and binary forms',
    // Tanzil: its notice, verbatim.
    'Tanzil Project - https://tanzil.net',
    'Copyright (C) 2007-2025 Tanzil Project',
    // OFL: the fonts' copyright and the licence.
    'Copyright 2010-2022 The Amiri Project Authors',
    'Copyright 2020 The Fraunces Project Authors',
    'SIL OPEN FONT LICENSE Version 1.1',
    // Apache-2.0: the model, its licence, its changes.
    'tarteel-ai/whisper-base-ar-quran',
    'Apache License',
    'quantized to q5_1',
    // CC BY 4.0: the author, the source, the licence, the changes.
    'Collin Fair',
    'https://github.com/cpfair/quran-align',
    'QuranLab',
    'Tafsir Center for Quranic Studies (https://tafsir.net)',
    'https://creativecommons.org/licenses/by/4.0/',
    'Changes:',
  ])('keeps what a licence asks: %s', (mention) => {
    expect(all).toContain(mention);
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

// The data's notice is generated with a checksum (tools/quran-data): its public part lives in
// tools/licences/public. The notices it quotes must still be those of the data, word for word.
describe('the public part of the Quran data notice', () => {
  it('quotes the notices of assets/data/NOTICE.txt word for word', () => {
    const { readFileSync } = jest.requireActual<{
      readFileSync: (file: string, encoding: 'utf8') => string;
    }>('node:fs');
    const source = readFileSync(resolve(ROOT, 'assets/data/NOTICE.txt'), 'utf8');
    const shown = LICENCE_NOTICES.find((notice) => notice.id === 'quranData')?.text ?? '';
    for (const quoted of [
      'Tanzil Project - https://tanzil.net',
      'Copyright (C) 2007-2025 Tanzil Project',
      'License: Creative Commons Attribution 3.0',
      'MIT License, Copyright (c) 2026 Mohamad Hajj Rabee',
      'MIT License, Copyright (c) 2020 Quran-Center',
    ]) {
      expect(shown).toContain(quoted);
      expect(source).toContain(quoted);
    }
  });
});
