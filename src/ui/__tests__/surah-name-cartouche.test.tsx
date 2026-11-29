import { render, screen } from '@testing-library/react-native';

import { SurahNameCartouche } from '../components/surah-name-cartouche';
import { fontFamily, pieceSizes } from '../tokens';
import { styleOf, withDescendants } from '../test-support/environment';

describe('SurahNameCartouche', () => {
  it('writes the name exactly as given, in the title font of Arabic names', async () => {
    await render(<SurahNameCartouche name="الكهف" testID="cartouche" />);
    const text = withDescendants(
      screen.getByTestId('cartouche', { includeHiddenElements: true }),
    ).find((element) => element.type === 'Text');
    expect(text?.props.children).toBe('الكهف');
    expect(styleOf(text!).fontFamily).toBe(fontFamily.quranTitle);
    expect(styleOf(text!).fontSize).toBe(pieceSizes.cartouche.medium.fontSize);
  });

  it('is hidden from screen readers: the name beside it says the same', async () => {
    await render(<SurahNameCartouche name="الكهف" size="small" testID="cartouche" />);
    expect(screen.queryByTestId('cartouche')).toBeNull();
    expect(screen.getByTestId('cartouche', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('grows with the name: a minimum height, never a fixed one', async () => {
    await render(<SurahNameCartouche name="الأنعام" testID="cartouche" />);
    const frame = screen.getByTestId('cartouche', { includeHiddenElements: true });
    expect(styleOf(frame).minHeight).toBe(pieceSizes.cartouche.medium.height);
    expect(styleOf(frame).height).toBeUndefined();
  });
});
