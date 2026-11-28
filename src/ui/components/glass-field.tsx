import { useState, type ReactNode, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { Icon } from '../native';
import type { IconSymbol } from '../native/types';
import { layout, pieceSizes, radius, spacing, stateOpacity, textStyles } from '../tokens';
import { useColors } from '../use-colors';
import { AppText } from './app-text';

/**
 * What a field of the account asks for. Each kind chooses the keyboard, the suggestions and what
 * the system may fill in (text-fields.md › Best practices: show the appropriate keyboard type;
 * README of docs/design/compte, "Champs"): `newPassword` lets iCloud Keychain offer a strong
 * password, `password` offers the saved one, `name` the first name of the contact card.
 */
export type GlassFieldKind = 'email' | 'password' | 'newPassword' | 'name' | 'pseudo';

const BEHAVIOUR: Readonly<
  Record<
    GlassFieldKind,
    Pick<
      TextInputProps,
      'keyboardType' | 'autoCapitalize' | 'autoCorrect' | 'autoComplete' | 'textContentType'
    > & { readonly isSecret: boolean; readonly isLatin: boolean }
  >
> = {
  email: {
    keyboardType: 'email-address',
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'email',
    textContentType: 'emailAddress',
    isSecret: false,
    isLatin: true,
  },
  password: {
    keyboardType: 'default',
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'current-password',
    textContentType: 'password',
    isSecret: true,
    isLatin: true,
  },
  newPassword: {
    keyboardType: 'default',
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'new-password',
    textContentType: 'newPassword',
    isSecret: true,
    isLatin: true,
  },
  name: {
    keyboardType: 'default',
    autoCapitalize: 'words',
    autoCorrect: false,
    autoComplete: 'given-name',
    textContentType: 'givenName',
    isSecret: false,
    isLatin: false,
  },
  pseudo: {
    keyboardType: 'ascii-capable',
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'username-new',
    textContentType: 'username',
    isSecret: false,
    isLatin: true,
  },
};

const ALERT: IconSymbol = { ios: 'exclamationmark.circle', android: 'error' };
const EYE: IconSymbol = { ios: 'eye', android: 'visibility' };
const EYE_OFF: IconSymbol = { ios: 'eye.slash', android: 'visibility_off' };

export interface GlassFieldMessage {
  readonly text: string;
  /** A way out under the message ("Se connecter avec cette adresse"). */
  readonly action?: { readonly label: string; readonly onPress: () => void };
}

export interface GlassFieldProps {
  /** Shown above the field, and what VoiceOver says (text-fields.md: a label beside the hint). */
  label: string;
  value: string;
  onChange: (text: string) => void;
  kind: GlassFieldKind;
  placeholder?: string;
  /** Draws the field in the error colour; the message under it says why. */
  hasError?: boolean;
  /** An error said where it happened (README, principle 3), in words and with a symbol. */
  message?: GlassFieldMessage;
  /** Greyed while an answer is awaited (states 05, 09, 13). */
  isDisabled?: boolean;
  /** For a secret field: what VoiceOver says on the eye, to show and to hide what was typed. */
  showLabel?: string;
  hideLabel?: string;
  maxLength?: number;
  autoFocus?: boolean;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmit?: () => void;
  inputRef?: Ref<TextInputInstance>;
  testID?: string;
}

/**
 * A field of the account panel (docs/design/compte `.field`): its label above, the system's text
 * field in the glass's fill, 52 points high, a ring in the action colour while it is typed in and
 * in the error colour when it is wrong, and the message under it. The system field keeps its
 * cursor, its selection, its suggestions and its automatic filling; a secret field has the eye
 * to show what was typed, a 44-point button (text-fields.md › Mobile: buttons at the trailing
 * end). The text follows the person's text size.
 */
export function GlassField({
  label,
  value,
  onChange,
  kind,
  placeholder,
  hasError = false,
  message,
  isDisabled = false,
  showLabel,
  hideLabel,
  maxLength,
  autoFocus,
  returnKeyType,
  onSubmit,
  inputRef,
  testID,
}: GlassFieldProps) {
  const colors = useColors();
  const behaviour = BEHAVIOUR[kind];
  const [isFocused, setFocused] = useState(false);
  const [isShown, setShown] = useState(false);
  const { isSecret, isLatin, ...keyboard } = behaviour;
  const ring = hasError
    ? colors.accountError
    : isFocused
      ? colors.actionTint
      : colors.glassFieldEdge;
  return (
    <View style={styles.field}>
      <AppText variant="footnote" color="muted" style={styles.label}>
        {label}
      </AppText>
      <View
        style={[
          styles.box,
          {
            backgroundColor: colors.glassField,
            borderColor: ring,
            borderWidth:
              hasError || isFocused ? pieceSizes.accountFieldRing : pieceSizes.accountFieldEdge,
          },
          isDisabled && styles.disabled,
        ]}
      >
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={message?.text}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.tertiaryLabel}
          editable={!isDisabled}
          secureTextEntry={isSecret && !isShown}
          maxLength={maxLength}
          autoFocus={autoFocus}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={colors.actionTint}
          testID={testID}
          style={[
            styles.input,
            { color: colors.label },
            // An address or a password is Latin text, written left to right in Arabic too.
            isLatin ? styles.latin : null,
          ]}
          {...keyboard}
        />
        {isSecret ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isShown ? hideLabel : showLabel}
            onPress={() => setShown((shown) => !shown)}
            disabled={isDisabled}
            style={({ pressed }) => [styles.eye, pressed && styles.pressed]}
            testID={testID === undefined ? undefined : `${testID}-eye`}
          >
            <Icon symbol={isShown ? EYE_OFF : EYE} color="muted" />
          </Pressable>
        ) : null}
      </View>
      {message === undefined ? null : <FieldMessage message={message} />}
    </View>
  );
}

/** The message under a field: the alert symbol, the words in the error colour, the way out. */
export function FieldMessage({ message }: { message: GlassFieldMessage }) {
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      <Icon symbol={ALERT} textStyle="footnote" color="accountError" />
      <View style={styles.messageWords}>
        <AppText variant="footnote" color="accountError" accessibilityRole="alert">
          {message.text}
        </AppText>
        {message.action === undefined ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={message.action.onPress}
            hitSlop={spacing.sm}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <AppText variant="subheadEmphasized" color="actionTint">
              {message.action.label}
            </AppText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export interface GlassInlineFieldProps extends Omit<
  GlassFieldProps,
  'message' | 'showLabel' | 'hideLabel'
> {
  /** Written before the value, outside it ("@" before the pseudo). */
  prefix?: string;
  /** At the trailing end: the state of the value (a tick, the activity indicator, an alert). */
  trailing?: ReactNode;
  /** The second row of a group: no top corners, a hairline above. */
  isLast?: boolean;
}

/**
 * A field as a row of a group (the profile step, `.group .frow`): its label at the leading end,
 * the value after it, an optional state at the trailing end. Two rows make one rounded group.
 */
export function GlassInlineField({
  label,
  value,
  onChange,
  kind,
  placeholder,
  hasError = false,
  isDisabled = false,
  maxLength,
  autoFocus,
  returnKeyType,
  onSubmit,
  inputRef,
  prefix,
  trailing,
  isLast = false,
  testID,
}: GlassInlineFieldProps) {
  const colors = useColors();
  const [isFocused, setFocused] = useState(false);
  const { isSecret, isLatin, ...keyboard } = BEHAVIOUR[kind];
  const ring = hasError ? colors.accountError : isFocused ? colors.actionTint : 'transparent';
  return (
    <View
      style={[
        styles.row,
        isLast ? styles.rowLast : styles.rowFirst,
        { borderColor: ring, borderWidth: pieceSizes.accountFieldRing },
        isLast ? { borderTopColor: hasError || isFocused ? ring : colors.glassFieldEdge } : null,
        isDisabled && styles.disabled,
      ]}
    >
      <AppText variant="body" color="muted" style={styles.rowLabel}>
        {label}
      </AppText>
      <View style={[styles.rowValue, isLatin ? styles.latinRow : null]}>
        {prefix === undefined ? null : (
          <AppText variant="body" color="muted" accessible={false}>
            {prefix}
          </AppText>
        )}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.tertiaryLabel}
          editable={!isDisabled}
          secureTextEntry={isSecret}
          maxLength={maxLength}
          autoFocus={autoFocus}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={colors.actionTint}
          testID={testID}
          style={[styles.input, { color: colors.label }, isLatin ? styles.latin : null]}
          {...keyboard}
        />
      </View>
      {trailing === undefined ? null : <View style={styles.trailing}>{trailing}</View>}
    </View>
  );
}

/** Two `GlassInlineField` rows in one rounded group, in the glass's fill. */
export function GlassFieldGroup({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.group,
        { backgroundColor: colors.glassField, borderColor: colors.glassFieldEdge },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { alignSelf: 'stretch', rowGap: spacing.sm },
  label: { marginHorizontal: spacing.xs },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: pieceSizes.accountFieldHeight,
    borderRadius: radius.lg,
    paddingStart: spacing.md,
    paddingEnd: spacing.xs,
  },
  input: {
    flex: 1,
    minHeight: layout.touchTarget,
    fontSize: textStyles.body.fontSize,
    paddingVertical: spacing.sm,
    paddingEnd: spacing.sm,
  },
  latin: { writingDirection: 'ltr' },
  eye: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: spacing.sm,
    marginHorizontal: spacing.xs,
  },
  messageWords: { flex: 1, rowGap: spacing.xs },
  action: { alignSelf: 'flex-start', minHeight: layout.touchTarget - spacing.md },
  group: {
    alignSelf: 'stretch',
    borderRadius: radius.lg,
    borderWidth: pieceSizes.accountFieldEdge,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: pieceSizes.accountFieldHeight,
    paddingHorizontal: spacing.md,
    columnGap: spacing.sm,
  },
  rowFirst: { borderTopStartRadius: radius.lg, borderTopEndRadius: radius.lg },
  rowLast: { borderBottomStartRadius: radius.lg, borderBottomEndRadius: radius.lg },
  rowLabel: { minWidth: pieceSizes.accountRowLabel },
  rowValue: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  latinRow: { direction: 'ltr' },
  trailing: {
    minWidth: layout.touchTarget - spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: stateOpacity.pressed },
  disabled: { opacity: stateOpacity.disabled },
});
