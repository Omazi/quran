import { fireEvent, render, screen } from '@testing-library/react-native';

import { MenuPicker as DefaultMenuPicker } from '../native/default';
import { MenuPicker as IosMenuPicker } from '../native/ios';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  touchTargetHeight,
} from '../test-support/environment';
import { swiftUITitleFonts } from '../tokens';

afterEach(resetDeviceConditions);

type Found = ReturnType<typeof screen.container.queryAll>[number];

function firstOf(match: (element: Found) => boolean): Found {
  const found = screen.container.queryAll(
    (element) => element.props !== undefined && element.props !== null && match(element),
  )[0];
  if (found === undefined) throw new Error('Nothing rendered matches');
  return found;
}

type Period = 'today' | 'week' | 'month' | 'all-time';
const OPTIONS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Aujourd’hui' },
  { value: 'week', label: 'Cette semaine' },
  { value: 'month', label: 'Ce mois-ci' },
  { value: 'all-time', label: 'Depuis le début' },
];

describe('MenuPicker, Android and the web', () => {
  async function renderPicker(onChange = jest.fn()) {
    await render(
      <DefaultMenuPicker<Period>
        label="Période"
        options={OPTIONS}
        value="week"
        onChange={onChange}
        testID="period"
      />,
    );
    return onChange;
  }

  it('is a button that writes the current choice as its title, named by what it chooses', async () => {
    await renderPicker();
    const button = screen.getByRole('button', { name: 'Période' });
    expect(button.props.accessibilityValue).toEqual({ text: 'Cette semaine' });
    expect(screen.getByText('Cette semaine')).toBeOnTheScreen();
    expect(touchTargetHeight(button)).toBeGreaterThanOrEqual(44);
  });

  it('opens the menu of the choices, the current one checked, and closes on a choice', async () => {
    const onChange = await renderPicker();
    await fireEvent.press(screen.getByRole('button', { name: 'Période' }));
    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => item.props.accessibilityLabel)).toEqual(OPTIONS.map((o) => o.label));
    expect(
      screen.getByRole('menuitem', { name: 'Cette semaine' }).props.accessibilityState,
    ).toEqual({ selected: true });
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ce mois-ci' }));
    expect(onChange).toHaveBeenCalledWith('month');
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  it('closes without a change when the current choice or the outside is touched', async () => {
    const onChange = await renderPicker();
    await fireEvent.press(screen.getByRole('button', { name: 'Période' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Cette semaine' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Période' }));
    await fireEvent.press(screen.getByTestId('period-outside'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  it('has no left or right of its own in Arabic', async () => {
    setDeviceConditions({ rightToLeft: true });
    await renderPicker();
    await fireEvent.press(screen.getByRole('button', { name: 'Période' }));
    expect(directionDependentStyles(screen.getByTestId('period-menu'))).toEqual([]);
  });
});

describe('MenuPicker on an iPhone', () => {
  it('is the system menu with a picker of the choices, its label the title face and the chevrons', async () => {
    const onChange = jest.fn();
    await render(
      <IosMenuPicker<Period>
        label="Période"
        options={OPTIONS}
        value="week"
        onChange={onChange}
        testID="period"
      />,
    );
    const picker = firstOf(
      ({ props }) => props.selection === 'week' && typeof props.onSelectionChange === 'function',
    );
    picker.props.onSelectionChange({ nativeEvent: { selection: 'month' } });
    expect(onChange).toHaveBeenCalledWith('month');
    const chevrons = firstOf(({ props }) => props.systemName === 'chevron.up.chevron.down');
    expect(chevrons).toBeTruthy();
    const title = firstOf(
      ({ props }) =>
        Array.isArray(props.modifiers) &&
        JSON.stringify(props.modifiers).includes(swiftUITitleFonts.latin),
    );
    expect(title).toBeTruthy();
  });

  it('writes its title in Amiri Bold in Arabic', async () => {
    setDeviceConditions({ rightToLeft: true });
    await render(
      <IosMenuPicker<Period> label="الفترة" options={OPTIONS} value="week" onChange={jest.fn()} />,
    );
    const title = firstOf(
      ({ props }) =>
        Array.isArray(props.modifiers) &&
        JSON.stringify(props.modifiers).includes(swiftUITitleFonts.arabic),
    );
    expect(title).toBeTruthy();
  });
});
