import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon, ProgressIndicator } from '../native';
import type { IconSymbol } from '../native/types';
import { layout, spacing } from '../tokens';
import { ActionButton } from './action-button';
import { AppText } from './app-text';

/** What a screen has to say instead of its content. */
export type ContentStateKind = 'loading' | 'empty' | 'offline' | 'error';

/** A gesture the state offers: always a capsule of the app (`ActionButton`, D87), never alone. */
export interface ContentStateAction {
  /** Starts with a verb: "Réessayer", "Mon QR code". */
  label: string;
  onPress: () => void;
  symbol?: IconSymbol;
  accessibilityHint?: string;
  testID?: string;
}

interface StateWithWords {
  kind: 'empty' | 'offline' | 'error';
  /** What is missing or what happened, in a few words: "Aucun marque-page". */
  title: string;
  /** What to do next, in one sentence: never a dead end (writing.md). */
  text: string;
  /**
   * The symbol above the words. Defaults to the kind's: none for `empty` (give one), `wifi.slash`
   * offline, `exclamationmark.triangle` for an error.
   */
  symbol?: IconSymbol;
  /**
   * A picture of the app's world in place of the symbol (two gardens side by side for « pas encore
   * de proches »). Decorative: hidden from VoiceOver by whoever draws it.
   */
  picture?: ReactNode;
  /** The gesture that fills the screen or fixes it: the filled capsule. */
  primary?: ContentStateAction;
  /** A second way, quieter: the tonal capsule beside it. */
  secondary?: ContentStateAction;
  /** `centre` (default): in the middle of the room it has. `top`: under a field or a choice. */
  placement?: 'centre' | 'top';
  testID?: string;
}

interface LoadingState {
  kind: 'loading';
  /** What is coming, for VoiceOver: "Chargement de tes proches". */
  accessibilityLabel: string;
  testID?: string;
}

export type ContentStateProps = StateWithWords | LoadingState;

const OFFLINE: IconSymbol = { ios: 'wifi.slash', android: 'wifi_off' };
const FAILED: IconSymbol = { ios: 'exclamationmark.triangle', android: 'warning' };

/**
 * The one piece for what a screen shows instead of its content (ui-award, planche 11 « États vides
 * et erreurs », D88; design-system skill › Components, 7 and 8: every async or list screen renders
 * through one content-state view): loading, empty, offline, error. While the content comes, the
 * system's activity indicator without a duration it cannot know (progress-indicators.md › Best
 * practices). Otherwise a picture of the app's world or a symbol in gold, what is missing in the
 * title face, the next step in one sentence (writing.md › Provide clear next steps on any blank
 * screens; ux-writing › Empty states), and the capsules that take it, side by side, stacked when
 * the text is large (typography.md › Supporting Dynamic Type). The gestures are always the app's
 * capsules, never a system button alone in its host (D87).
 */
export function ContentState(props: ContentStateProps) {
  const { fontScale } = useWindowDimensions();
  if (props.kind === 'loading') {
    return (
      <View style={styles.centre} testID={props.testID}>
        <ProgressIndicator accessibilityLabel={props.accessibilityLabel} />
      </View>
    );
  }
  const { kind, title, text, picture, primary, secondary, placement = 'centre', testID } = props;
  const symbol = props.symbol ?? (kind === 'offline' ? OFFLINE : kind === 'error' ? FAILED : null);
  const isSideBySide = fontScale <= layout.sideBySideMaxFontScale;
  const actions = [primary, secondary].filter(
    (action): action is ContentStateAction => action !== undefined,
  );
  const isRow = actions.length > 1 && isSideBySide;
  return (
    <View style={[styles.state, placement === 'centre' && styles.centred]} testID={testID}>
      {picture !== undefined ? (
        <View style={styles.picture}>{picture}</View>
      ) : symbol !== null ? (
        <View style={styles.symbol} testID={testID === undefined ? undefined : `${testID}-symbol`}>
          <Icon symbol={symbol} textStyle="display" color="goldInk" />
        </View>
      ) : null}
      <AppText variant="title2" color="ink" align="center" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="callout" color="ink2" align="center">
        {text}
      </AppText>
      {actions.length === 0 ? null : (
        <View
          style={[styles.actions, isRow ? styles.row : styles.column]}
          testID={testID === undefined ? undefined : `${testID}-actions`}
        >
          {actions.map((action, index) => (
            <ActionButton
              key={action.label}
              variant={index === 0 ? 'filled' : 'tonal'}
              label={action.label}
              symbol={action.symbol}
              accessibilityHint={action.accessibilityHint}
              onPress={action.onPress}
              grows={isRow}
              fullWidth={!isRow}
              testID={action.testID}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  state: {
    alignItems: 'center',
    gap: spacing.s2,
    paddingTop: spacing.s8,
    paddingHorizontal: spacing.s5,
  },
  centred: { flex: 1, justifyContent: 'center', paddingTop: 0 },
  picture: { alignSelf: 'stretch', alignItems: 'center', marginBottom: spacing.s4 },
  symbol: { marginBottom: spacing.s3 },
  actions: { alignSelf: 'stretch', marginTop: spacing.s5, gap: spacing.s2 },
  row: { flexDirection: 'row' },
  column: { flexDirection: 'column' },
});
