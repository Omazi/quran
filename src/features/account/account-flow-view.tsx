import { useEffect } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useGenderedTranslation } from '@/features/gender';
import { DawnEarth } from '@/features/onboarding';
import {
  AppText,
  AppearanceScope,
  GlassSheetPanel,
  GlassSurface,
  Icon,
  glassVeilMinimum,
  spacing,
  useAppearance,
  useReducedMotion,
  useSafeInsets,
  type IconSymbol,
} from '@/ui';

import {
  ChoiceStep,
  EmailStep,
  ExpiredStep,
  ForgotStep,
  GenderStep,
  InboxStep,
  NewPasswordStep,
  type StepProps,
} from './account-steps';
import { ProfileStep } from './profile-step';
import type { AccountStep } from './use-account-flow';
import { usePseudoField, type PseudoChecker, type PseudoField } from './use-pseudo-field';

const SAVED: IconSymbol = { ios: 'checkmark.circle.fill', android: 'check_circle' };
/** How long "Ton jardin est sauvegardé" stays before the garden is left alone. */
export const DONE_TOAST_MS = 2400;
/** The step's fade, short (motion.md › Best practices: brief, and gone with Reduce Motion). */
const STEP_FADE_MS = 220;

export interface AccountFlowViewProps extends StepProps {
  /** The appearance of the glass: the night values over a night sky. */
  readonly appearance: 'light' | 'dark';
  readonly veil: number;
  readonly isKeyboardUp: boolean;
  readonly checker: PseudoChecker | null;
  /** Opens the Mail app; null where there is none to open. */
  readonly onOpenMail: (() => void) | null;
  /** A pseudo field fixed from outside (the preview of the states); otherwise a live one. */
  readonly fixedField?: PseudoField;
}

/** The steps the person can leave by swiping down (they show the grabber, as the mockup). */
const HAS_GRABBER: ReadonlySet<AccountStep['name']> = new Set([
  'choice',
  'new-password',
  'expired',
  'gender',
]);

/**
 * The account flow on its one glass panel (docs/design/compte): the step of the model, the panel
 * growing to the top while the keyboard is up, then "Ton jardin est sauvegardé" alone over the
 * garden. Since D98 (ui-award `account`) the panel floats over the dawn of the presentation's
 * first page, the bare earth and its plan in gold (`DawnEarth`), whatever the hour: its glass and
 * words then take the phone's appearance (`account-dark`: the same dawn, the night glass). The
 * saved toast leaves the person's own garden, at its hour, alone again.
 */
export function AccountFlowView({
  model,
  actions,
  appearance,
  veil,
  isKeyboardUp,
  checker,
  onOpenMail,
  fixedField,
}: AccountFlowViewProps) {
  const insets = useSafeInsets();
  const reducedMotion = useReducedMotion();
  const screen = useWindowDimensions();
  const phone = useAppearance();
  const { step } = model;
  const isDone = step.name === 'done';
  // Over the dawn, the phone's appearance and the thick glass of the panel (`.acct.glass.strong`).
  const shown = isDone ? appearance : phone;
  const panelVeil = Math.max(veil, glassVeilMinimum.accountPanel[phone]);
  return (
    <AppearanceScope appearance={shown}>
      {isDone ? null : (
        <DawnEarth
          width={screen.width}
          height={screen.height}
          top={insets.top}
          testID="account-dawn"
        />
      )}
      {isDone ? (
        <DoneToast appearance={appearance} veil={veil} onDone={actions.close} />
      ) : (
        <View
          style={[
            styles.area,
            {
              paddingTop: insets.top + spacing.sm,
              paddingBottom: (isKeyboardUp ? 0 : insets.bottom) + spacing.sm,
            },
          ]}
        >
          <GlassSheetPanel
            appearance={phone}
            veil={panelVeil}
            isTall={isKeyboardUp}
            hasGrabber={HAS_GRABBER.has(step.name)}
            testID="account-panel"
          >
            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
            >
              <Animated.View
                key={stepKey(step)}
                entering={reducedMotion ? undefined : FadeIn.duration(STEP_FADE_MS)}
                style={styles.step}
              >
                <StepOf
                  model={model}
                  actions={actions}
                  checker={checker}
                  onOpenMail={onOpenMail}
                  fixedField={fixedField}
                />
              </Animated.View>
            </ScrollView>
          </GlassSheetPanel>
        </View>
      )}
    </AppearanceScope>
  );
}

function stepKey(step: AccountStep): string {
  return step.name === 'email' ? `email-${step.mode}` : step.name;
}

function StepOf({
  model,
  actions,
  checker,
  onOpenMail,
  fixedField,
}: StepProps & Pick<AccountFlowViewProps, 'checker' | 'onOpenMail' | 'fixedField'>) {
  switch (model.step.name) {
    case 'choice':
      return <ChoiceStep model={model} actions={actions} />;
    case 'email':
      return <EmailStep model={model} actions={actions} />;
    case 'forgot':
      return <ForgotStep model={model} actions={actions} />;
    case 'inbox':
      return <InboxStep model={model} actions={actions} onOpenMail={onOpenMail} />;
    case 'new-password':
      return <NewPasswordStep model={model} actions={actions} />;
    case 'expired':
      return <ExpiredStep model={model} actions={actions} />;
    case 'profile':
      if (!model.isProfileReady) return null;
      return fixedField === undefined ? (
        <ProfileWithField model={model} actions={actions} checker={checker} />
      ) : (
        <ProfileStep model={model} actions={actions} field={fixedField} />
      );
    case 'gender':
      return <GenderStep model={model} actions={actions} />;
    case 'done':
      return null;
  }
}

/** The pseudo field lives as long as the profile step, from the pseudo offered. */
function ProfileWithField({
  model,
  actions,
  checker,
}: StepProps & { readonly checker: PseudoChecker | null }) {
  const { t } = useGenderedTranslation('account');
  const field = usePseudoField({
    checker,
    initial: model.initialPseudo,
    suggestionWord: t('profile.suggestionWord'),
  });
  return <ProfileStep model={model} actions={actions} field={field} />;
}

/**
 * "Ton jardin est sauvegardé" (state 23): the panel has gone down, the garden is alone, a glass
 * capsule says it at the top, then leaves.
 */
function DoneToast({
  appearance,
  veil,
  onDone,
}: {
  appearance: 'light' | 'dark';
  veil: number;
  onDone: () => void;
}) {
  const { t } = useGenderedTranslation('account');
  const insets = useSafeInsets();
  useEffect(() => {
    const timer = setTimeout(onDone, DONE_TOAST_MS);
    return () => clearTimeout(timer);
  }, [onDone]);
  return (
    <View style={[styles.toastArea, { paddingTop: insets.top + spacing.sm }]} pointerEvents="none">
      <GlassSurface
        appearance={appearance}
        shape="capsule"
        veil={veil}
        accessible
        accessibilityLabel={t('done.saved')}
        testID="account-done"
      >
        <View style={styles.toast} accessibilityLiveRegion="polite">
          <Icon symbol={SAVED} textStyle="subheadEmphasized" color="meterStrong" />
          <AppText variant="subheadEmphasized">{t('done.saved')}</AppText>
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, justifyContent: 'flex-end' },
  scroll: { flexGrow: 1 },
  step: { flexGrow: 1 },
  toastArea: { flex: 1, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
