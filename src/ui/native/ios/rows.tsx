import {
  DatePicker,
  HStack,
  LabeledContent,
  Picker,
  Stepper,
  Text,
  Toggle,
} from '@expo/ui/swift-ui';
import {
  accessibilityHidden,
  accessibilityValue,
  datePickerStyle,
  disabled as disabledModifier,
  labelsHidden,
  monospacedDigit,
  pickerStyle,
  tag,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { spacing } from '../../tokens';
import { useColors } from '../../use-colors';
import { useGroupedListAppearance, useGroupedListGuard } from '../grouped-list-scope';
import type { ChoiceRowProps, StepperRowProps, SwitchRowProps, TimePickerRowProps } from '../types';
import { assertStepperRange, dateToTimeOfDay, timeOfDayToDate } from '../validation';
import { useListInk } from './list-ink';

/**
 * The system switch, in a list row, with the row's text as its label. Tinted with the app's one
 * green (`action`), not the system's: two greens side by side said two things, and the system's
 * reaches 2.2:1 on a card where `action` reaches 7.7:1 (D106; toggles.md › Mobile: « you might want
 * to use your app's accent color instead », with enough contrast against the off state).
 */
export function SwitchRow({
  label,
  detail,
  value,
  onChange,
  disabled = false,
  testID,
}: SwitchRowProps) {
  useGroupedListGuard('SwitchRow');
  const colors = useColors();
  const ink = useListInk();
  const isGarden = useGroupedListAppearance() === 'garden';
  const modifiers = [tint(colors.action), disabledModifier(disabled)];
  if (detail === undefined) {
    return (
      <Toggle
        label={label}
        isOn={value}
        onIsOnChange={onChange}
        testID={testID}
        modifiers={modifiers}
      />
    );
  }
  // The system's title and subtitle: two texts as the label, the second styled by the list
  // (Expo UI `Toggle`: « the first represents the title and the second the subtitle »).
  return (
    <Toggle isOn={value} onIsOnChange={onChange} testID={testID} modifiers={modifiers}>
      <Text>{label}</Text>
      {/* On the paper of a garden list, the subtitle in the app's secondary ink (D106). */}
      <Text modifiers={isGarden ? [ink.secondary] : undefined}>{detail}</Text>
    </Toggle>
  );
}

/**
 * The system stepper next to the value it changes, because a stepper shows none
 * (steppers.md › Best practices). The stepper keeps its label for screen readers and speaks the
 * value; the written value is not read a second time.
 */
export function StepperRow({
  label,
  value,
  valueLabel,
  min,
  max,
  step = 1,
  onChange,
  testID,
}: StepperRowProps) {
  useGroupedListGuard('StepperRow');
  assertStepperRange({ value, min, max, step });
  const { secondary } = useListInk();
  return (
    <LabeledContent label={label}>
      <HStack spacing={spacing.md}>
        <Text modifiers={[monospacedDigit(), secondary, accessibilityHidden()]}>{valueLabel}</Text>
        <Stepper
          label={label}
          value={value}
          min={min}
          max={max}
          step={step}
          onValueChange={onChange}
          testID={testID}
          modifiers={[labelsHidden(), accessibilityValue(valueLabel)]}
        />
      </HStack>
    </LabeledContent>
  );
}

/**
 * The system's pop-up button: a flat list of mutually exclusive options, whose label lets
 * people guess the options without opening it (pop-up-buttons.md › Best practices). On the paper
 * of a garden list its value is written in the app's secondary ink, not in the accent: the green
 * says « here, act », and every value of the settings was green (D110; audit A to Z, 67;
 * color.md › Best practices: avoid using the same color to mean different things). The row stays
 * the system's button.
 */
export function ChoiceRow<Value extends string>({
  label,
  options,
  value,
  onChange,
  testID,
}: ChoiceRowProps<Value>) {
  useGroupedListGuard('ChoiceRow');
  const colors = useColors();
  const isGarden = useGroupedListAppearance() === 'garden';
  return (
    <Picker<Value>
      label={label}
      selection={value}
      onSelectionChange={onChange}
      testID={testID}
      modifiers={[pickerStyle('menu'), ...(isGarden ? [tint(colors.ink2)] : [])]}
    >
      {options.map((option) => (
        <Text key={option.value} modifiers={[tag(option.value)]}>
          {option.label}
        </Text>
      ))}
    </Picker>
  );
}

/**
 * The system's compact time picker: a button that shows the time in the app's accent colour,
 * which comes from the host, and opens the editor in place (pickers.md › Mobile).
 */
export function TimePickerRow({ label, value, onChange, testID }: TimePickerRowProps) {
  useGroupedListGuard('TimePickerRow');
  return (
    <DatePicker
      title={label}
      selection={timeOfDayToDate(value)}
      displayedComponents={['hourAndMinute']}
      onDateChange={(date) => onChange(dateToTimeOfDay(date))}
      testID={testID}
      modifiers={[datePickerStyle('compact')]}
    />
  );
}
