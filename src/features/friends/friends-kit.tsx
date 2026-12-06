/**
 * The pieces of the Proches tab that the shared design system does not have: the page under its
 * sky, a row of a card, a pair of buttons that stacks at large text sizes, and the text field in
 * the field shape of the mockups (docs/design/visite.png, accueil.png, bienvenue.png). Cards,
 * buttons, avatars, rows of dots, text and symbols are the shared components of src/ui, in the
 * one palette (tokens `palette`, D39).
 */

import { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { playHaptic } from '@/features/feedback';
import {
  AppText,
  EdgeVeil,
  friendShapes,
  getWritingDirection,
  Icon,
  layout,
  pieceSizes,
  radius,
  spacing,
  stateOpacity,
  TEXT_FIELD_BEHAVIOURS,
  textStyles,
  useBackdropGradient,
  useColors,
  useColorValues,
  useElevation,
  type IconSymbol,
  type TextColorRole,
  type TextFieldRowProps,
} from '@/ui';

// --- Surfaces --------------------------------------------------------------------------------

/**
 * `visit`: the sky of the visit, warm at the top, sage at the bottom: the home screen's garden
 * gradient (`backdropGradients.growing`, visite.png). `page`: the paper, as Coran and Profil are
 * (audit A to Z, 42: the peach at the top of Proches was the only one among the tabs; D109).
 */
export type FriendsSky = 'visit' | 'page';

export function useSkyStyle(sky: FriendsSky): ViewStyle {
  const colors = useColorValues();
  const growing = useBackdropGradient('growing');
  if (sky === 'visit') {
    const stops = growing.map(([offset, color]) => `${color} ${offset * 100}%`).join(', ');
    const [, bottom] = growing[growing.length - 1] ?? [1, colors.canvas];
    return { backgroundColor: bottom, backgroundImage: `linear-gradient(180deg, ${stops})` };
  }
  return { backgroundColor: colors.canvas };
}

export interface FriendsPageProps {
  children: ReactNode;
  sky?: FriendsSky;
  /**
   * True for a page under the navigation bar: the bar keeps the top clear. The root of the tab
   * has no bar and keeps the status bar clear itself (layout.md › Guides and safe areas).
   */
  isUnderBar?: boolean;
  /** Content laid out by the caller, without the page's scroll view. */
  isBare?: boolean;
  /**
   * The root of the tab, under the floating tab bar: a veil of the paper lies over its foot, so
   * that what scrolls dies out before it passes under the glass (D106, `EdgeVeil`; audit 43).
   */
  isUnderTabBar?: boolean;
  testID?: string;
}

/** The ground of every page of the tab: the sky, the safe areas, and a scroll view. */
export function FriendsPage({
  children,
  sky = 'page',
  isUnderBar = false,
  isBare = false,
  isUnderTabBar = false,
  testID,
}: FriendsPageProps) {
  const skyStyle = useSkyStyle(sky);
  const ground = useColorValues().canvas;
  const edges: readonly Edge[] = isUnderBar ? ['left', 'right'] : ['top', 'left', 'right'];
  return (
    <SafeAreaView edges={edges} style={[styles.page, skyStyle]} testID={testID}>
      {isBare ? (
        children
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.pageContent}
        >
          {children}
        </ScrollView>
      )}
      {isUnderTabBar ? (
        <EdgeVeil bar="tabBar" color={ground} testID={`${testID ?? 'friends-page'}-tab-veil`} />
      ) : null}
    </SafeAreaView>
  );
}

/** A hairline between two rows of a card. */
export function FriendsSeparator() {
  const colors = useColors();
  return <View style={[styles.separator, { backgroundColor: colors.divider }]} />;
}

// --- Buttons ---------------------------------------------------------------------------------

/**
 * Two buttons side by side at the same size (`ActionButton` with `grows`), stacked at large text
 * sizes so that their labels keep whole words (buttons.md › Style: style, not size, tells the
 * preferred one; typography.md › Supporting Dynamic Type).
 */
export function FriendsButtonPair({
  children,
  isSideBySide,
  testID,
}: {
  children: ReactNode;
  /** Set by `useButtonPairLayout` when the labels are measured; otherwise the text size decides. */
  isSideBySide?: boolean;
  testID?: string;
}) {
  const { fontScale } = useWindowDimensions();
  const isRow = isSideBySide ?? fontScale <= layout.sideBySideMaxFontScale;
  return (
    <View style={isRow ? styles.pairRow : styles.pairColumn} testID={testID}>
      {children}
    </View>
  );
}

/**
 * Two buttons side by side while each label holds on one line; one under the other as soon as a
 * label needs two (a word is never cut, the font never shrinks: layout.md › Adaptability,
 * typography.md › wrap rather than truncate), and always from the largest text sizes. `labels`
 * names what is shown: when it changes, the row is tried again.
 */
export function useButtonPairLayout(labels: string): {
  isSideBySide: boolean;
  onLabelLineCount: (lines: number) => void;
} {
  const { fontScale } = useWindowDimensions();
  const shown = `${fontScale}|${labels}`;
  const [wrapped, setWrapped] = useState<string | null>(null);
  const onLabelLineCount = useCallback(
    (lines: number) => {
      if (lines > 1) setWrapped(shown);
    },
    [shown],
  );
  return {
    isSideBySide: fontScale <= layout.sideBySideMaxFontScale && wrapped !== shown,
    onLabelLineCount,
  };
}

/**
 * A square button that names one way of doing something, its symbol above its word, on the pale
 * green of a quieter action ("Scanner", "Mon QR code"; maquettes 2026-11-26, "friends"). Tiles
 * share a row at the same size, as a set of choices (buttons.md › Style), and keep at least 44
 * points (› Best practices) and a press state. The word wraps rather than shrinks.
 */
export function FriendsTile({
  label,
  symbol,
  onPress,
  accessibilityLabel,
  testID,
}: {
  label: string;
  symbol: IconSymbol;
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: colors.actionTonal },
        pressed && styles.pressed,
      ]}
    >
      <Icon symbol={symbol} textStyle="title2" color="actionTint" />
      <AppText variant="subheadEmphasized" color="actionTint" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

// --- Rows ------------------------------------------------------------------------------------

/**
 * A row of a card: an optional leading piece (an avatar), a label and its detail, a trailing
 * value, and a chevron when it opens a page (lists-and-tables.md › Best practices). The chevron
 * follows the direction of reading (right-to-left.md › Flip controls that show progress).
 */
export function FriendsRow({
  label,
  labelAccessory,
  detail,
  value,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  labelColor = 'label',
  isHighlighted = false,
  testID,
}: {
  label: string;
  /** Beside the label, on its line: the mark « Exemple » of what is invented (D119). */
  labelAccessory?: ReactNode;
  detail?: string;
  value?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  labelColor?: TextColorRole;
  isHighlighted?: boolean;
  testID?: string;
}) {
  const colors = useColors();
  const isMirrored = getWritingDirection() === 'rtl';
  const content = (
    <>
      {leading}
      <View style={styles.rowWords}>
        {labelAccessory === undefined ? (
          <AppText color={labelColor}>{label}</AppText>
        ) : (
          <View style={styles.rowLabelLine}>
            <AppText color={labelColor} style={styles.rowLabel}>
              {label}
            </AppText>
            {labelAccessory}
          </View>
        )}
        {detail === undefined ? null : (
          <AppText variant="subhead" color="muted">
            {detail}
          </AppText>
        )}
      </View>
      {value === undefined ? null : (
        <AppText color="muted" style={styles.rowValue}>
          {value}
        </AppText>
      )}
      {trailing}
      {onPress === undefined ? null : (
        // The chevron points the way of reading (right-to-left.md › Flip controls that show
        // progress).
        <View style={isMirrored ? styles.mirrored : undefined}>
          <Icon symbol={CHEVRON} textStyle="footnote" color="muted" />
        </View>
      )}
    </>
  );
  const rowStyle = [
    styles.row,
    isHighlighted && [styles.highlighted, { backgroundColor: colors.actionTonal }],
  ];
  if (onPress === undefined) {
    return (
      <View
        style={rowStyle}
        testID={testID}
        accessible={accessibilityLabel !== undefined}
        accessibilityLabel={accessibilityLabel}
      >
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const CHEVRON: IconSymbol = { ios: 'chevron.forward', android: 'chevron_right' };
const SEARCH_SYMBOL: IconSymbol = { ios: 'magnifyingglass', android: 'search' };
const CLEAR_SYMBOL: IconSymbol = { ios: 'xmark.circle.fill', android: 'cancel' };

// --- Fields ----------------------------------------------------------------------------------

const KEYBOARD = {
  default: 'default',
  'email-address': 'email-address',
  'number-pad': 'number-pad',
  'web-search': 'web-search',
} as const;

const AUTOFILL = {
  none: 'off',
  name: 'name',
  emailAddress: 'email',
  oneTimeCode: 'one-time-code',
} as const;

const CONTENT_TYPE = {
  none: 'none',
  name: 'name',
  emailAddress: 'emailAddress',
  oneTimeCode: 'oneTimeCode',
} as const;

/**
 * The system text field (UITextField on iOS) in the field shape of the mockups: the page's cream
 * inside a card, rounded, with the keyboard and suggestions of what it asks for
 * (text-fields.md › Best practices). A search field has the search symbol at its leading end and
 * a clear button of 44 points while it has text (search-fields.md).
 */
export function FriendsTextField({
  label,
  placeholder,
  value,
  onChange,
  kind = 'text',
  maxLength,
  onSubmit,
  clearLabel,
  ground = 'field',
  testID,
}: TextFieldRowProps & {
  /** `field`: the cream inside a white card. `surface`: white, on the page itself (5b). */
  ground?: 'field' | 'surface';
}) {
  const colors = useColors();
  const behaviour = TEXT_FIELD_BEHAVIOURS[kind];
  return (
    <View style={[styles.field, { backgroundColor: colors[ground] }]}>
      {kind === 'search' ? <Icon symbol={SEARCH_SYMBOL} color="muted" /> : null}
      <TextInput
        accessibilityLabel={label}
        placeholder={placeholder ?? label}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChange}
        maxLength={maxLength}
        onSubmitEditing={onSubmit}
        keyboardType={KEYBOARD[behaviour.keyboard]}
        autoCapitalize={behaviour.capitalization}
        autoCorrect={behaviour.autocorrect}
        autoComplete={AUTOFILL[behaviour.content]}
        textContentType={CONTENT_TYPE[behaviour.content]}
        returnKeyType={behaviour.returnKey}
        selectionColor={colors.actionTint}
        testID={testID}
        style={[styles.input, { color: colors.label }]}
      />
      {kind === 'search' && value !== '' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel ?? label}
          onPress={() => onChange('')}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
        >
          <Icon symbol={CLEAR_SYMBOL} color="muted" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  pageContent: {
    flexGrow: 1,
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenMargin,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  separator: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  mirrored: { transform: [{ scaleX: -1 }] },
  pressed: { opacity: stateOpacity.pressed },
  pairRow: { flexDirection: 'row', gap: layout.controlGap },
  pairColumn: { flexDirection: 'column', gap: layout.controlGap },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.controlGap,
    minHeight: layout.touchTarget,
    paddingVertical: spacing.sm,
  },
  highlighted: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    marginHorizontal: -spacing.sm,
  },
  tile: {
    flex: 1,
    minHeight: pieceSizes.wayTile,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
  },
  rowWords: { flex: 1, gap: spacing.xs / 2 },
  // The label and its mark on one line, the mark under the label when the text is large.
  rowLabelLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.sm,
    rowGap: spacing.xs / 2,
  },
  rowLabel: { flexShrink: 1 },
  rowValue: { flexShrink: 1 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: layout.touchTarget,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: layout.touchTarget,
    fontSize: textStyles.body.fontSize,
    textAlign: 'auto',
  },
  clear: {
    minWidth: layout.touchTarget,
    minHeight: layout.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

// --- The list at scale (D94) -----------------------------------------------------------------

export interface FriendsFilterOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  readonly count: number;
  /** The count as the language writes it. */
  readonly countText: string;
}

/**
 * The filters of the list (« Tous 8 », « Aujourd’hui 4 », « Ont soif 2 »; recommandation.md,
 * section 7): capsules in a row that slides, the chosen one in full green, each with its count in
 * words for VoiceOver and « sélectionné » (segmented-controls.md › Best practices: closely related
 * choices that change a view, their selection always shown). 36 points high, their touch area 44.
 */
export function FriendsFilters<Value extends string>({
  options,
  value,
  onChange,
  countLabel,
  testID,
}: {
  options: readonly FriendsFilterOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** « 8 proches », for VoiceOver. */
  countLabel: (count: number) => string;
  testID?: string;
}) {
  const colors = useColors();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={listStyles.filters}
      style={listStyles.filtersBand}
      testID={testID}
    >
      {options.map((option) => {
        const isOn = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={`${option.label}, ${countLabel(option.count)}`}
            accessibilityState={{ selected: isOn }}
            hitSlop={FILTER_SLOP}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              listStyles.filter,
              isOn
                ? { backgroundColor: colors.action }
                : { backgroundColor: colors.card, borderColor: colors.hairlineStrong },
              !isOn && listStyles.filterOutline,
              pressed && styles.pressed,
            ]}
            testID={testID === undefined ? undefined : `${testID}-${option.value}`}
          >
            <AppText variant="subheadEmphasized" color={isOn ? 'onAction' : 'heading'}>
              {option.label}
            </AppText>
            <AppText variant="subhead" color={isOn ? 'onAction' : 'muted'}>
              {option.countText}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const FILTER_SLOP = (layout.touchTarget - friendShapes.filter) / 2;

/**
 * The index of letters at the trailing edge, from thirty friends (recommandation.md, section 7;
 * the index of the phone's Contacts): the letters that have someone; a touch jumps to its letter,
 * and the finger slides along it, a light tick per letter (playing-haptics.md › Selection). For
 * VoiceOver it is one adjustable element whose value is the letter, raised or lowered with a
 * swipe, as in Contacts. Its letters are 16 points high, under the 44 of a button: like the
 * system's index, it is read by sliding (SKILLS.md, deviation of D94).
 */
export function LetterIndex({
  letters,
  onLetter,
  label,
  testID,
}: {
  letters: readonly string[];
  onLetter: (index: number) => void;
  label: string;
  testID?: string;
}) {
  const [current, setCurrent] = useState(0);
  const last = useRef(-1);
  const choose = (index: number) => {
    const clamped = Math.max(0, Math.min(letters.length - 1, index));
    if (clamped === last.current) return;
    last.current = clamped;
    setCurrent(clamped);
    playHaptic('selection');
    onLetter(clamped);
  };
  const fromTouch = (event: GestureResponderEvent) =>
    choose(Math.floor(event.nativeEvent.locationY / friendShapes.index.letter));
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: letters[current] ?? '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) =>
        choose(current + (event.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(event) => {
        last.current = -1;
        fromTouch(event);
      }}
      onResponderMove={fromTouch}
      style={listStyles.index}
      testID={testID}
    >
      {letters.map((letter) => (
        <View key={letter} style={listStyles.indexLetter}>
          <AppText variant="caption" color="actionTint" align="center">
            {letter}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * The short message that names what was just done (« Encouragement envoyé à Bambou »;
 * recommandation.md, section 7): the heart of a row has no word, the message writes it. A capsule
 * on the paper above the tab bar, which VoiceOver also hears (voiceover.md › Navigation: say what
 * changed). It goes by itself; nothing to answer.
 */
export function FriendsToast({ message, bottom }: { message: string | null; bottom: number }) {
  const colors = useColors();
  const shadow = useElevation('floating');
  if (message === null) return null;
  return (
    <View pointerEvents="none" style={[listStyles.toastRoom, { bottom }]}>
      <View
        accessibilityLiveRegion="polite"
        style={[listStyles.toast, { backgroundColor: colors.card, boxShadow: shadow }]}
        testID="friends-toast"
      >
        <Icon symbol={TOAST_CHECK} textStyle="subheadEmphasized" color="waterFill" />
        <AppText variant="subheadEmphasized" color="heading" style={listStyles.toastWords}>
          {message}
        </AppText>
      </View>
    </View>
  );
}

const TOAST_CHECK: IconSymbol = { ios: 'checkmark', android: 'check' };

const listStyles = StyleSheet.create({
  filtersBand: { flexGrow: 0, marginHorizontal: -layout.screenMargin },
  filters: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenMargin,
    paddingVertical: FILTER_SLOP,
  },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.xs + spacing.xs / 2,
    minHeight: friendShapes.filter,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md - spacing.xs,
  },
  filterOutline: { borderWidth: layout.outlineWidth },
  index: {
    position: 'absolute',
    end: 0,
    width: friendShapes.index.width,
    alignItems: 'center',
  },
  indexLetter: { height: friendShapes.index.letter, justifyContent: 'center' },
  toastRoom: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    minHeight: friendShapes.filter,
    maxWidth: '90%',
    borderRadius: radius.full,
    paddingStart: spacing.md - spacing.xs,
    paddingEnd: spacing.md,
    paddingVertical: spacing.xs,
  },
  toastWords: { flexShrink: 1 },
});
