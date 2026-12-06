import {
  Button as SwiftUIButton,
  Form,
  HStack,
  Image,
  Label,
  LabeledContent,
  Section,
  Spacer,
  Text,
} from '@expo/ui/swift-ui';
import {
  accessibilityHidden,
  accessibilityLabel,
  font,
  foregroundStyle,
  headerProminence,
  listRowBackground,
  onLongPressGesture,
  scrollContentBackground,
} from '@expo/ui/swift-ui/modifiers';
import { StyleSheet, View } from 'react-native';

import { quranDisplayText } from '../../quran-display';
import { appleTextStyles, fontFamily, quranTextStyles, spacing } from '../../tokens';
import { useColors } from '../../use-colors';
import {
  GroupedListScope,
  useGroupedListAppearance,
  useGroupedListGuard,
} from '../grouped-list-scope';
import type { GroupedListProps, ListRowProps, ListSectionProps } from '../types';
import { useListInk } from './list-ink';
import { SwiftUIHost } from './swiftui-host';

/**
 * The system's grouped list: headers, footers and space separate the groups
 * (lists-and-tables.md › Style). It scrolls by itself and fills the place it is given. In the
 * garden appearance the form hides its own background, so the screen's warm canvas shows
 * through, and each section gives its rows the white of the mockups' cards (see `ListSection`).
 * With a clear background the form hides its background too, and the screen's backdrop shows
 * around the system's own rounded groups.
 */
export function GroupedList({
  children,
  header,
  appearance = 'system',
  background = 'system',
  testID,
}: GroupedListProps) {
  // The garden canvas and a clear list both need the Form to draw no background of its own; the
  // groups keep theirs (the system's, or the garden's white rows).
  const hidesBackground = appearance === 'garden' || background === 'clear';
  const list = (
    <SwiftUIHost size="fill">
      <Form
        testID={testID}
        modifiers={hidesBackground ? [scrollContentBackground('hidden')] : undefined}
      >
        <GroupedListScope appearance={appearance} background={background}>
          {children}
        </GroupedListScope>
      </Form>
    </SwiftUIHost>
  );
  if (header === undefined) return list;
  // The header is React Native content outside the Form: the Form insets each of its rows from
  // the side edges, which a row cannot undo (`listRowInsets` only moves content inside the row).
  return (
    <View style={styles.column}>
      <View testID="grouped-list-header">{header}</View>
      {list}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1 },
});

export function ListSection({ title, titleQuran, footer, children }: ListSectionProps) {
  useGroupedListGuard('ListSection');
  const colors = useColors();
  const appearance = useGroupedListAppearance();
  const ink = useListInk();
  const isGarden = appearance === 'garden';
  // With Quran text in the header, the header is built here: the title as the system draws it,
  // the Arabic at the trailing end in the Quran font, growing with the text size. The system's
  // increased header prominence raises the title next to the Arabic, which is larger: otherwise
  // the number would be the smallest text of the group (layout.md › Visual hierarchy).
  const hasQuranHeader = title !== undefined && titleQuran !== undefined;
  const header = hasQuranHeader ? (
    <HStack>
      <Text>{title}</Text>
      <Spacer />
      <Text
        modifiers={[
          font({
            family: fontFamily.quranPostScript,
            size: quranTextStyles.openingWords.fontSize,
            textStyle: appleTextStyles.title2,
          }),
          foregroundStyle(colors.ink),
        ]}
      >
        {quranDisplayText(titleQuran)}
      </Text>
    </HStack>
  ) : isGarden && title !== undefined ? (
    // On the paper, the title in the app's secondary ink, still styled by the list (D106).
    <Text modifiers={[ink.secondary]}>{title}</Text>
  ) : undefined;
  const modifiers = [
    ...(hasQuranHeader ? [headerProminence('increased')] : []),
    // Applied to the section, the row background reaches each of its rows.
    ...(isGarden ? [listRowBackground(colors.surface)] : []),
  ];
  return (
    <Section
      modifiers={modifiers.length === 0 ? undefined : modifiers}
      title={header === undefined ? title : undefined}
      header={header}
      footer={
        footer === undefined ? undefined : (
          <Text modifiers={isGarden ? [ink.note] : undefined}>{footer}</Text>
        )
      }
    >
      {children}
    </Section>
  );
}

/**
 * A row of text. With `onPress`, the row opens something and shows a disclosure indicator
 * (lists-and-tables.md › Mobile). The system draws that indicator only for its own navigation
 * link, which needs a SwiftUI navigation stack the app does not have: the row is a button with
 * the `chevron.forward` symbol, which points the other way in Arabic.
 */
export function ListRow({
  label,
  symbol,
  value,
  valueAccessibilityLabel,
  onPress,
  onLongPress,
  testID,
}: ListRowProps) {
  useGroupedListGuard('ListRow');
  const colors = useColors();
  const ink = useListInk();
  const isGarden = useGroupedListAppearance() === 'garden';
  const valueModifiers = [
    // The system draws a value in its secondary grey; on the paper, the app's (D106).
    ...(isGarden ? [ink.secondary] : []),
    ...(valueAccessibilityLabel === undefined ? [] : [accessibilityLabel(valueAccessibilityLabel)]),
  ];
  // The value as written, and as VoiceOver says it when its written form is abbreviated.
  const valueText =
    value === undefined ? null : (
      <Text modifiers={valueModifiers.length === 0 ? undefined : valueModifiers}>{value}</Text>
    );
  // A hidden gesture adds no look of its own (the version row opens the voice diagnostics).
  const hidden = onLongPress === undefined ? undefined : [onLongPressGesture(onLongPress)];
  if (onPress === undefined && symbol === undefined) {
    return value === undefined ? (
      <Text modifiers={hidden} testID={testID}>
        {label}
      </Text>
    ) : (
      <LabeledContent label={label} modifiers={hidden} testID={testID}>
        {valueText}
      </LabeledContent>
    );
  }
  // With a symbol, the system label: the symbol at the leading end, in the tint the list gives
  // a button (the accent), at the size of the body text. The words in the app's ink: inside the
  // system's Button, the « primary » level is the button's tint, which wrote « Notifications » in
  // green; a row that opens a page is not an action (D110: green only says « act »).
  const words = <Text modifiers={[foregroundStyle(colors.ink)]}>{label}</Text>;
  const title =
    symbol === undefined ? (
      words
    ) : (
      <Label
        icon={
          <Image
            systemName={symbol.ios}
            modifiers={[font({ textStyle: appleTextStyles.body }), accessibilityHidden()]}
          />
        }
      >
        {words}
      </Label>
    );
  if (onPress === undefined) {
    return (
      <LabeledContent label={title} testID={testID}>
        {valueText}
      </LabeledContent>
    );
  }
  return (
    <SwiftUIButton onPress={onPress} testID={testID}>
      <LabeledContent label={title}>
        <HStack spacing={spacing.sm}>
          {valueText}
          <Image
            systemName="chevron.forward"
            modifiers={[
              font({ textStyle: appleTextStyles.footnote, weight: 'semibold' }),
              ink.faint,
              accessibilityHidden(),
            ]}
          />
        </HStack>
      </LabeledContent>
    </SwiftUIButton>
  );
}
