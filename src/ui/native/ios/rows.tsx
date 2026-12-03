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
import { PlatformColor } from 'react-native';

import { iosSwitchColorName, spacing } from '../../tokens';
import { useGroupedListGuard } from '../grouped-list-scope';
import type { ChoiceRowProps, StepperRowProps, SwitchRowProps, TimePickerRowProps } from '../types';
import { assertStepperRange, dateToTimeOfDay, timeOfDayToDate } from '../validation';

/**
 * The system switch, in a list row, with the row's text as its label. It keeps the system's own
 * green, stated here because the host tints everything else with the accent
 * (toggles.md › Mobile: change the default colour of a switch only if necessary).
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
  const modifiers = [tint(PlatformColor(iosSwitchColorName)), disabledModifier(disabled)];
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
      <Text>{detail}</Text>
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
  return (
    <LabeledContent label={label}>
      <HStack spacing={spacing.md}>
        <Text modifiers={[monospacedDigit(), accessibilityHidden()]}>{valueLabel}</Text>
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
 * people guess the options without opening it (pop-up-buttons.md › Best practices).
 */
export function ChoiceRow<Value extends string>({
  label,
  options,
  value,
  onChange,
  testID,
}: ChoiceRowProps<Value>) {
  useGroupedListGuard('ChoiceRow');
  return (
    <Picker<Value>
      label={label}
      selection={value}
      onSelectionChange={onChange}
      testID={testID}
      modifiers={[pickerStyle('menu')]}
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
