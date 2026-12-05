/**
 * One row of « Tu lis l'arabe ? » (D58), shared by the page of the presentation and by the sheet
 * of the reader (D114): the same words, the same radio, one copy.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { ReadsArabicRow } from '../reads-arabic-row';

// Read with Node's own modules, typed here: the project has no Node types.
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

afterEach(resetDeviceConditions);

describe('the row of an answer', () => {
  it.each([
    ['fr', 'yes', 'Oui, Le texte arabe, seul'],
    ['fr', 'a-little', 'Un peu, L’arabe ; touche un mot pour sa phonétique'],
    ['fr', 'not-yet', 'Pas encore, La phonétique sous chaque verset'],
    ['en', 'not-yet', 'Not yet, The phonetics under each verse'],
    ['ar', 'yes', 'نعم, النص العربي وحده'],
  ] as const)('%s, %s: a radio that says "%s"', async (language, answer, name) => {
    await showLanguage(language);
    await render(
      <ReadsArabicRow
        answer={answer}
        isChosen={false}
        hasDivider={false}
        onPress={() => undefined}
        testID="row"
      />,
    );
    expect(screen.getByRole('radio', { name })).toBeOnTheScreen();
  });

  it('tells a screen reader which one is chosen, and answers a touch', async () => {
    await showLanguage('fr');
    const onPress = jest.fn();
    await render(
      <ReadsArabicRow answer="yes" isChosen hasDivider onPress={onPress} testID="row" />,
    );
    const row = screen.getByTestId('row');
    expect(row).toBeChecked();
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is at least 44 points tall: a touch target', async () => {
    await showLanguage('fr');
    await render(
      <ReadsArabicRow
        answer="yes"
        isChosen={false}
        hasDivider={false}
        onPress={jest.fn()}
        testID="row"
      />,
    );
    const { style } = screen.getByTestId('row').props as { style: unknown };
    const flat = (Array.isArray(style) ? style : [style]).flat(3);
    expect(
      Math.max(
        ...flat.map((s: { minHeight?: number } | false | null) => (s ? (s.minHeight ?? 0) : 0)),
      ),
    ).toBeGreaterThanOrEqual(44);
  });

  it('is the one copy: the page of the presentation no longer draws its own rows', () => {
    const page = readFileSync(resolve('src/features/onboarding/pages/phonetics-page.tsx'), 'utf8');
    expect(page).toContain("from '@/features/reader/reads-arabic-row'");
    expect(page).not.toContain('function AnswerRow');
  });
});
