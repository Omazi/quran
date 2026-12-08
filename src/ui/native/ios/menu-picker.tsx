import { HStack, Image, Menu, Picker, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, font, foregroundStyle, tag } from '@expo/ui/swift-ui/modifiers';

import { getWritingDirection } from '../../direction';
import { arabicTitleStyles, menuPickerShape, swiftUITitleFonts, textStyles } from '../../tokens';
import { useColorValues } from '../../use-colors';
import type { MenuPickerProps } from '../types';
import { SwiftUIHost } from './swiftui-host';

/**
 * The system pop-up button (pop-up-buttons.md): SwiftUI's `Menu`, whose label is the current choice
 * in the title face (Fraunces, Amiri Bold in Arabic, D106), scaled with Dynamic Type from the
 * Title 2 style (`Font.custom(_:size:relativeTo:)`), and the system's up-and-down chevrons; its
 * content a `Picker`, which the system draws as the menu's checked choices. The menu, its
 * material and its haptics are the system's (liquid-glass.md › Where the material belongs).
 */
export function MenuPicker<Value extends string>({
  label,
  options,
  value,
  onChange,
  testID,
}: MenuPickerProps<Value>) {
  const colors = useColorValues();
  const isArabic = getWritingDirection() === 'rtl';
  const size = isArabic ? arabicTitleStyles.title2.fontSize : textStyles.title2.fontSize;
  const current = options.find((option) => option.value === value);
  return (
    <SwiftUIHost size="content">
      <Menu
        testID={testID}
        modifiers={[accessibilityLabel(label)]}
        label={
          <HStack spacing={menuPickerShape.chevronGap}>
            <Text
              modifiers={[
                font({
                  family: isArabic ? swiftUITitleFonts.arabic : swiftUITitleFonts.latin,
                  size,
                  textStyle: 'title2',
                }),
                foregroundStyle(colors.heading),
              ]}
            >
              {current?.label ?? ''}
            </Text>
            <Image
              systemName="chevron.up.chevron.down"
              size={menuPickerShape.chevronSize}
              color={colors.ink3}
            />
          </HStack>
        }
      >
        <Picker<Value> label={label} selection={value} onSelectionChange={onChange}>
          {options.map((option) => (
            <Text key={option.value} modifiers={[tag(option.value)]}>
              {option.label}
            </Text>
          ))}
        </Picker>
      </Menu>
    </SwiftUIHost>
  );
}
