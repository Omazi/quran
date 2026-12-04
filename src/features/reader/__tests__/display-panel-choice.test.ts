/**
 * The reader's « Affichage » and the settings share one mapping of the phonetics (D110, Finitions):
 * `settings/phonetic-choice.ts`. The panel keeps no copy of it: two copies drift apart, and the
 * same setting would then be said two ways.
 */
// Read with Node's own modules, typed here: the project has no Node types.
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

const PANEL = readFileSync(resolve('src/features/reader/display-panel.tsx'), 'utf8');

describe('the reader’s display panel and the phonetic choice of the settings', () => {
  it('imports the shared choices, the reading of a choice and what a choice stores', () => {
    expect(PANEL).toMatch(/from '@\/features\/settings\/phonetic-choice'/);
    for (const name of ['PHONETIC_CHOICES', 'phoneticChoiceOf', 'settingsOfPhoneticChoice']) {
      expect(PANEL).toContain(name);
    }
  });

  it('has no copy of the mapping', () => {
    expect(PANEL).not.toMatch(/function phoneticChoiceOf/);
    expect(PANEL).not.toMatch(/const CHOICES/);
    expect(PANEL).not.toMatch(/type PhoneticChoice =/);
  });
});
