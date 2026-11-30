/**
 * The "Uthmani | Simple" choice of the reader's bottom bar. On iOS (CI photo
 * ecran-lecteur-uthmani-fr-sombre.png) its labels were missing: a segment that keeps `flex: 1`
 * AND asks for `flexBasis: 'auto'` gets a basis of 0 from Yoga (a defined `flex` above 0 wins
 * over `auto`), so it is as wide as its padding and the label has no room. A segment that fits
 * its content must therefore carry no `flex` at all.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { resetDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { ReaderSegmented } from '../contents-parts';

const OPTIONS = [
  { value: 'uthmani', label: 'Uthmani' },
  { value: 'imlaei', label: 'Simple' },
] as const;

afterEach(resetDeviceConditions);

describe('ReaderSegmented', () => {
  it('in a bar, sizes each segment by its label: no flex, so no zero basis', async () => {
    await render(
      <ReaderSegmented
        label="Écriture"
        options={OPTIONS}
        value="uthmani"
        onChange={jest.fn()}
        fitsContent
        tone="glass"
      />,
    );
    for (const name of ['Uthmani', 'Simple']) {
      const style = styleOf(screen.getByRole('radio', { name }));
      expect(style.flex).toBeUndefined();
      expect(style.flexGrow).toBe(0);
      expect(style.flexBasis).toBe('auto');
    }
  });

  it('on a page, shares the width equally between the segments', async () => {
    await render(
      <ReaderSegmented label="Écriture" options={OPTIONS} value="imlaei" onChange={jest.fn()} />,
    );
    for (const name of ['Uthmani', 'Simple']) {
      expect(styleOf(screen.getByRole('radio', { name })).flex).toBe(1);
    }
  });

  it('shows both labels as text and marks the selected one', async () => {
    const onChange = jest.fn();
    await render(
      <ReaderSegmented
        label="Écriture"
        options={OPTIONS}
        value="uthmani"
        onChange={onChange}
        fitsContent
        tone="glass"
      />,
    );
    expect(screen.getByText('Uthmani')).toBeOnTheScreen();
    expect(screen.getByText('Simple')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Uthmani' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Simple' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Simple' }));
    expect(onChange).toHaveBeenCalledWith('imlaei');
  });

  it('shares the room left after the labels when asked, so a long label is not cut', async () => {
    await render(
      <ReaderSegmented
        label="Afficher"
        options={[
          { value: 'surahs', label: 'Sourates' },
          { value: 'juz', label: 'Juz' },
          { value: 'bookmarks', label: 'Marque-pages' },
        ]}
        value="surahs"
        onChange={jest.fn()}
        sharesFromLabels
      />,
    );
    for (const name of ['Sourates', 'Juz', 'Marque-pages']) {
      const style = styleOf(screen.getByRole('radio', { name }));
      // No `flex`: a basis of 0 would cut the label again (see the top of this file).
      expect(style.flex).toBeUndefined();
      expect(style).toMatchObject({ flexGrow: 1, flexShrink: 1, flexBasis: 'auto' });
    }
  });

  it("gives each segment the track's padding as touch, 44 points from edge to edge", async () => {
    await render(
      <ReaderSegmented label="Écriture" options={OPTIONS} value="uthmani" onChange={jest.fn()} />,
    );
    const segment = screen.getByRole('radio', { name: 'Uthmani' });
    const { minHeight } = styleOf(segment);
    const slop = segment.props.hitSlop as { top: number; bottom: number };
    expect(Number(minHeight) + slop.top + slop.bottom).toBeGreaterThanOrEqual(44);
  });
});
