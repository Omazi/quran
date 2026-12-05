import { useSharedValue } from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';

import { ActionButton, AppText, type IconSymbol } from '@/ui';

import { DEEP_LISTENING } from '../config';
import { WaterRosette } from '../rosette/water-rosette';
import { DeepStage, deepRosetteFrame, useStageSize } from './deep-stage';
import { ResultActions } from './result-layout';

export interface OutcomeViewProps {
  /** The bar's title: « Reconnaître un passage ». */
  readonly barTitle: string;
  readonly title: string;
  readonly description: string;
  /**
   * The next step: start, listen again, or open the settings. The one prominent button. Absent
   * when no step here can help (a missing voice model): closing is then the one button.
   */
  readonly action?: {
    readonly label: string;
    readonly onPress: () => void;
    readonly symbol?: IconSymbol;
  };
  readonly closeLabel: string;
  readonly onClose: () => void;
  /**
   * « Prêt quand tu l'es »: the rosette at full light and no second button (the close button of
   * the bar is there). Otherwise the listening is over: the rosette is dimmed, closing is offered
   * under the next step.
   */
  readonly isReady?: boolean;
  /**
   * A line of reassurance under the button, while ready (D114: « Le micro reste éteint jusque-là. »
   * at the first opening). Said once to the eye and to VoiceOver, in the foot where the button is.
   */
  readonly note?: string;
  readonly reducedMotion: boolean;
  readonly testID: string;
}

/**
 * A state of « Reconnaître » without a passage (D89; award mockup `listen`, `listen-none`,
 * `listen-denied`): ready, nothing recognised, the microphone refused, a failure. The same world
 * as the listening: the deep water, the rosette at its place and size, now still; one sentence
 * under the title says what to do, without blame (writing.md › Best practices: clear error
 * messages, clear next steps); one prominent button where « Arrêter » was (buttons.md › Style),
 * closing in words under it. Ready, the microphone stays off until the button.
 *
 * The buttons are the app's capsules (D87): the system button in its SwiftUI host did not answer
 * the finger on the iPhone.
 */
export function OutcomeView({
  barTitle,
  title,
  description,
  action,
  closeLabel,
  onClose,
  isReady = false,
  note,
  reducedMotion,
  testID,
}: OutcomeViewProps) {
  const { size, onLayout } = useStageSize();
  const level = useSharedValue(0);
  const found = useSharedValue(0);
  return (
    <DeepStage
      title={barTitle}
      closeLabel={closeLabel}
      onClose={onClose}
      size={size}
      onLayout={onLayout}
      testID={testID}
      rosette={
        <View style={isReady ? null : styles.dimmed}>
          <WaterRosette
            starRadius={deepRosetteFrame(size.width, size.height).radius}
            level={level}
            found={found}
            reducedMotion={reducedMotion}
            testID="still-rosette"
          />
        </View>
      }
      foot={
        action === undefined ? (
          <ResultActions
            primary={
              <ActionButton
                label={closeLabel}
                variant="onAction"
                onPress={onClose}
                testID={`${testID}-close`}
              />
            }
            plain={null}
          />
        ) : (
          <ResultActions
            primary={
              <ActionButton
                label={action.label}
                symbol={action.symbol}
                variant="onAction"
                onPress={action.onPress}
                testID={`${testID}-action`}
              />
            }
            plain={
              isReady ? (
                note === undefined ? null : (
                  <AppText
                    variant="footnote"
                    color="onDeep2"
                    align="center"
                    testID={`${testID}-note`}
                  >
                    {note}
                  </AppText>
                )
              ) : (
                <ActionButton
                  label={closeLabel}
                  variant="plain"
                  fullWidth={false}
                  onPress={onClose}
                  testID={`${testID}-close`}
                />
              )
            }
          />
        )
      }
    >
      <AppText variant="title1" color="onDeep" align="center" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="callout" color="onDeep2" align="center">
        {description}
      </AppText>
    </DeepStage>
  );
}

const styles = StyleSheet.create({
  dimmed: { opacity: DEEP_LISTENING.dimmedOpacity },
});
