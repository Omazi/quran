import type { ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ACCOUNT_CONFIG, type AccountProblem } from '@/domain/account';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  FieldMessage,
  GlassBackButton,
  GlassField,
  GlassNotice,
  GoogleMark,
  Icon,
  layout,
  pieceSizes,
  radius,
  SegmentedChoice,
  spacing,
  stateOpacity,
  useColors,
  StarMark,
  StrengthMeter,
  textStyles,
  type IconSymbol,
} from '@/ui';

import type { AccountFlowActions, AccountFlowModel, AccountProblemShown } from './use-account-flow';

const APPLE_LOGO: IconSymbol = { ios: 'apple.logo', android: 'person' };
const ENVELOPE: IconSymbol = { ios: 'envelope', android: 'mail' };
const OPEN_ENVELOPE: IconSymbol = { ios: 'envelope', android: 'mail' };

export interface StepProps {
  readonly model: AccountFlowModel;
  readonly actions: AccountFlowActions;
}

/** The problems said by a field or the notice themselves; the others go above the button. */
const SAID_BY_A_FIELD: ReadonlySet<AccountProblem> = new Set([
  'email-used',
  'email-invalid',
  'wrong-credentials',
  'weak-password',
  'offline',
]);

/** The words of a problem shown above the main button. */
export function useProblemText(): (shown: AccountProblemShown) => string {
  const { t } = useGenderedTranslation('account');
  return ({ problem, method }) => {
    switch (problem) {
      case 'not-configured':
        return t('errors.notConfigured', { method: t(`methods.${method ?? 'email'}`) });
      case 'rate-limited':
        return t('errors.rateLimited');
      case 'same-password':
        return t('errors.samePassword');
      case 'weak-password':
        return t('errors.weakPassword');
      case 'email-invalid':
        return t('errors.emailInvalid');
      case 'email-used':
        return t('errors.emailUsed');
      case 'wrong-credentials':
        return t('errors.wrongCredentials');
      case 'offline':
        return t('errors.offlineText');
      default:
        return t('errors.unknown');
    }
  };
}

/** The title of a step: the serif of the titles, a heading for VoiceOver. */
function StepTitle({
  children,
  align = 'start',
}: {
  children: string;
  align?: 'start' | 'center';
}) {
  return (
    <AppText variant="title1" color="heading" align={align} accessibilityRole="header">
      {children}
    </AppText>
  );
}

function Lead({ children, align = 'start' }: { children: ReactNode; align?: 'start' | 'center' }) {
  return (
    <AppText variant="subhead" color="muted" align={align}>
      {children}
    </AppText>
  );
}

// --- 01, 02: the choice -------------------------------------------------------------------------

/**
 * "Ton jardin est prêt." (state 01; « Garde ton jardin. » when opened from Réglages, D129), then Apple turning while its answer comes back (02). Apple
 * first and never smaller than the others (sign-in-with-apple.md › Displaying buttons), black by
 * day and white at night (› Black, › White: the panel is light by day, dark at night); Google in
 * its own colours; the e-mail as a quiet button; "Déjà un compte ? Se connecter"; "Plus tard".
 */
export function ChoiceStep({ model, actions }: StepProps) {
  const { t } = useGenderedTranslation('account');
  const problemText = useProblemText();
  const isBusy = model.busy !== null;
  const showsApple = Platform.OS !== 'android';
  return (
    <View style={styles.stack} testID="account-choice">
      <StarMark size={pieceSizes.accountStar} variant="outline" />
      <View style={styles.words}>
        {/* « Ton jardin est prêt. » is true on the first day only (D118); opened from Réglages,
            the title says what an account does for a garden that may be far along (D129). */}
        <StepTitle>{t(model.isInvitation ? 'choice.title' : 'choice.keepTitle')}</StepTitle>
        <Lead>{t(model.isInvitation ? 'choice.lead' : 'choice.keepLead')}</Lead>
      </View>
      <View style={styles.buttons}>
        {showsApple ? (
          <ActionButton
            variant="contrast"
            symbol={APPLE_LOGO}
            label={model.busy === 'apple' ? t('choice.loading') : t('choice.apple')}
            isLoading={model.busy === 'apple'}
            disabled={isBusy && model.busy !== 'apple'}
            onPress={() => actions.continueWith('apple')}
            testID="account-apple"
          />
        ) : null}
        <ActionButton
          variant="google"
          leading={<GoogleMark size={textStyles.headline.fontSize + spacing.xs} />}
          label={model.busy === 'google' ? t('choice.loading') : t('choice.google')}
          isLoading={model.busy === 'google'}
          disabled={isBusy && model.busy !== 'google'}
          onPress={() => actions.continueWith('google')}
          testID="account-google"
        />
        <ActionButton
          variant="field"
          symbol={ENVELOPE}
          label={t('choice.email')}
          disabled={isBusy}
          onPress={() => actions.openEmail('up')}
          testID="account-email"
        />
      </View>
      {model.problem === null ? null : (
        <FieldMessage message={{ text: problemText(model.problem) }} />
      )}
      <View style={styles.ways}>
        <View style={styles.foot}>
          <AppText variant="subhead" color="muted">
            {t('choice.have')}
          </AppText>
          <ActionButton
            variant="plain"
            fullWidth={false}
            label={t('choice.signIn')}
            disabled={isBusy}
            onPress={() => actions.openEmail('in')}
            testID="account-sign-in"
          />
        </View>
        <ActionButton
          variant="quiet"
          label={t('choice.later')}
          disabled={isBusy}
          onPress={actions.close}
          testID="account-later"
        />
      </View>
    </View>
  );
}

// --- 03 to 11: sign up, sign in ----------------------------------------------------------------

/**
 * The e-mail form, in its two modes (segmented-controls.md › Mobile: closely related subviews).
 * Each error is said under the field it concerns, what was typed is kept (README, principles 3
 * and 4), and the button says what is happening while the server answers (buttons.md › Mobile).
 */
export function EmailStep({ model, actions }: StepProps) {
  const { t } = useGenderedTranslation('account');
  const problemText = useProblemText();
  if (model.step.name !== 'email') return null;
  const mode = model.step.mode;
  const isUp = mode === 'up';
  const isBusy = model.busy !== null;
  const problem = model.problem?.problem ?? null;
  const isOffline = problem === 'offline';
  const emailMessage =
    problem === 'email-used'
      ? {
          text: t('errors.emailUsed'),
          action: { label: t('errors.emailUsedAction'), onPress: actions.signInWithSameAddress },
        }
      : problem === 'email-invalid'
        ? { text: t('errors.emailInvalid') }
        : undefined;
  const passwordMessage =
    problem === 'wrong-credentials' ? { text: t('errors.wrongCredentials') } : undefined;
  const ctaLabel = isBusy
    ? t(isUp ? 'up.loading' : 'in.loading')
    : isOffline
      ? t('errors.retry')
      : t(isUp ? 'up.cta' : 'in.cta');
  return (
    <View style={styles.stack} testID={`account-${mode}`}>
      <View style={styles.topRow}>
        <GlassBackButton label={t('back')} onPress={actions.back} disabled={isBusy} />
        <View
          style={[styles.segments, isBusy ? styles.dimmed : null]}
          pointerEvents={isBusy ? 'none' : 'auto'}
        >
          <SegmentedChoice
            label={t('segments.label')}
            options={[
              { value: 'up', label: t('segments.up') },
              { value: 'in', label: t('segments.in') },
            ]}
            value={mode}
            onChange={actions.changeMode}
            testID="account-segments"
          />
        </View>
      </View>
      <View style={styles.words}>
        <StepTitle>{t(isUp ? 'up.title' : 'in.title')}</StepTitle>
        <Lead>{t(isUp ? 'up.lead' : 'in.lead')}</Lead>
      </View>
      <GlassField
        kind="email"
        label={t('fields.email')}
        placeholder={t('fields.emailPlaceholder')}
        value={model.email}
        onChange={actions.changeEmail}
        hasError={emailMessage !== undefined}
        message={emailMessage}
        isDisabled={isBusy}
        returnKeyType="next"
        testID="account-email-field"
      />
      <View style={styles.passwordBlock}>
        <GlassField
          kind={isUp ? 'newPassword' : 'password'}
          label={t('fields.password')}
          placeholder={isUp ? t('fields.passwordPlaceholder') : undefined}
          value={model.password}
          onChange={actions.changePassword}
          hasError={passwordMessage !== undefined || model.isPasswordWeakShown}
          message={passwordMessage}
          isDisabled={isBusy}
          showLabel={t('fields.show')}
          hideLabel={t('fields.hide')}
          maxLength={ACCOUNT_CONFIG.passwordMaxLength}
          returnKeyType="go"
          onSubmit={model.canSubmitEmail ? actions.submitEmail : actions.leavePassword}
          testID="account-password-field"
        />
        {isUp ? <PasswordGuide model={model} /> : null}
        {isUp ? null : (
          <View style={styles.forgot}>
            <ActionButton
              variant="plain"
              fullWidth={false}
              label={t('in.forgot')}
              disabled={isBusy}
              onPress={actions.openForgot}
              testID="account-forgot"
            />
          </View>
        )}
      </View>
      {isOffline ? (
        <GlassNotice title={t('errors.offlineTitle')} text={t('errors.offlineText')} />
      ) : null}
      {model.problem !== null && !SAID_BY_A_FIELD.has(model.problem.problem) ? (
        <FieldMessage message={{ text: problemText(model.problem) }} />
      ) : null}
      <View style={styles.grow} />
      <ActionButton
        label={ctaLabel}
        isLoading={model.busy === 'sign-up' || model.busy === 'sign-in'}
        disabled={!model.canSubmitEmail}
        disabledLook="off"
        onPress={actions.submitEmail}
        testID="account-submit"
      />
    </View>
  );
}

/**
 * Under a new password: the rule while nothing is typed (03), then the gauge (04), and the rule in
 * red when the password was left too weak (07).
 */
function PasswordGuide({ model }: { model: AccountFlowModel }) {
  const { t } = useGenderedTranslation('account');
  if (model.strength === 'empty') {
    return (
      <AppText variant="footnote" color="muted" style={styles.hint}>
        {t('fields.passwordHint')}
      </AppText>
    );
  }
  const level = model.isPasswordWeakShown ? 'weak' : model.strength;
  return (
    <View style={styles.guide}>
      <StrengthMeter
        level={level}
        label={t('meter.label')}
        valueLabel={t(`meter.${level}`)}
        testID="account-meter"
      />
      {model.isPasswordWeakShown ? (
        <FieldMessage message={{ text: t('errors.weakPassword') }} />
      ) : null}
    </View>
  );
}

// --- 12, 13: forgotten password ----------------------------------------------------------------

export function ForgotStep({ model, actions }: StepProps) {
  const { t } = useGenderedTranslation('account');
  const problemText = useProblemText();
  const isBusy = model.busy !== null;
  const problem = model.problem?.problem ?? null;
  return (
    <View style={styles.stack} testID="account-forgot-step">
      <View style={styles.topRow}>
        <GlassBackButton label={t('back')} onPress={actions.back} disabled={isBusy} />
      </View>
      <View style={styles.words}>
        <StepTitle>{t('forgot.title')}</StepTitle>
        <Lead>{t('forgot.lead')}</Lead>
      </View>
      <GlassField
        kind="email"
        label={t('fields.email')}
        placeholder={t('fields.emailPlaceholder')}
        value={model.email}
        onChange={actions.changeEmail}
        hasError={problem === 'email-invalid'}
        message={problem === 'email-invalid' ? { text: t('errors.emailInvalid') } : undefined}
        isDisabled={isBusy}
        returnKeyType="send"
        onSubmit={actions.sendReset}
        testID="account-forgot-email"
      />
      {problem === 'offline' ? (
        <GlassNotice title={t('errors.offlineTitle')} text={t('errors.offlineText')} />
      ) : null}
      {model.problem !== null && !SAID_BY_A_FIELD.has(model.problem.problem) ? (
        <FieldMessage message={{ text: problemText(model.problem) }} />
      ) : null}
      <View style={styles.grow} />
      <ActionButton
        label={isBusy ? t('forgot.loading') : t('forgot.cta')}
        isLoading={model.busy === 'reset'}
        disabled={!model.canSendReset}
        disabledLook="off"
        onPress={actions.sendReset}
        testID="account-send-reset"
      />
    </View>
  );
}

// --- 14: check your inbox; 16: the link expired ------------------------------------------------

/** The envelope sealed by the gold star (state 14), grey once the link is no good (16). */
function SealedEnvelope({ isFaded = false }: { isFaded?: boolean }) {
  return (
    <View
      style={styles.envelope}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {/* The system's envelope, enlarged to the mockup's size: a symbol scales without loss. */}
      <View style={styles.envelopeSymbol}>
        <Icon
          symbol={OPEN_ENVELOPE}
          textStyle="largeTitle"
          color={isFaded ? 'tertiaryLabel' : 'actionTint'}
        />
      </View>
      <View style={styles.seal}>
        <StarMark size={pieceSizes.accountSeal} variant="seal" isFaded={isFaded} />
      </View>
    </View>
  );
}

/** Formats seconds as the countdown of the mockup: 0:45. */
export function countdownText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function InboxStep({
  model,
  actions,
  onOpenMail,
}: StepProps & { readonly onOpenMail: (() => void) | null }) {
  const { t } = useGenderedTranslation('account');
  if (model.step.name !== 'inbox') return null;
  const reason = model.step.reason;
  const waits = model.resendInSeconds > 0;
  return (
    <View style={styles.stack} testID="account-inbox">
      <View style={styles.topRow}>
        <GlassBackButton label={t('back')} onPress={actions.back} disabled={model.busy !== null} />
      </View>
      <View style={styles.centred}>
        <SealedEnvelope />
        <StepTitle align="center">{t('inbox.title')}</StepTitle>
        <Lead align="center">
          {t(reason === 'reset' ? 'inbox.resetBefore' : 'inbox.confirmBefore')}
          <AppText variant="subheadEmphasized" color="label">
            {model.email.trim()}
          </AppText>
          {t(reason === 'reset' ? 'inbox.resetAfter' : 'inbox.confirmAfter')}
        </Lead>
      </View>
      {onOpenMail === null ? null : (
        <ActionButton label={t('inbox.open')} onPress={onOpenMail} testID="account-open-mail" />
      )}
      <ActionButton
        variant="quiet"
        label={
          waits
            ? t('inbox.resendIn', { time: countdownText(model.resendInSeconds) })
            : t('inbox.resend')
        }
        disabled={waits || model.busy !== null}
        isLoading={model.busy === 'reset' || model.busy === 'sign-up'}
        onPress={actions.resend}
        testID="account-resend"
      />
      <AppText variant="footnote" color="muted" align="center">
        {t('inbox.small')}
      </AppText>
    </View>
  );
}

export function ExpiredStep({ model, actions }: StepProps) {
  const { t } = useGenderedTranslation('account');
  const hasAddress = model.email.trim() !== '';
  return (
    <View style={styles.stack} testID="account-expired">
      <View style={styles.centred}>
        <SealedEnvelope isFaded />
        <StepTitle align="center">{t('expired.title')}</StepTitle>
        <Lead align="center">{t('expired.lead')}</Lead>
      </View>
      <ActionButton
        label={t('expired.cta')}
        isLoading={model.busy === 'reset'}
        disabled={model.busy !== null}
        onPress={hasAddress ? actions.sendReset : actions.openForgot}
        testID="account-new-link"
      />
      <ActionButton
        variant="quiet"
        label={t('expired.back')}
        disabled={model.busy !== null}
        onPress={() => actions.openEmail('in')}
        testID="account-back-to-sign-in"
      />
    </View>
  );
}

// --- 15: the new password ----------------------------------------------------------------------

export function NewPasswordStep({ model, actions }: StepProps) {
  const { t } = useGenderedTranslation('account');
  const problemText = useProblemText();
  if (model.step.name !== 'new-password') return null;
  const isBusy = model.busy !== null;
  return (
    <View style={styles.stack} testID="account-new-password">
      <View style={styles.words}>
        <StepTitle>{t('newPassword.title')}</StepTitle>
        {model.step.email === null ? null : (
          <Lead>
            {t('newPassword.leadBefore')}
            <AppText variant="subheadEmphasized" color="label">
              {model.step.email}
            </AppText>
            {t('newPassword.leadAfter')}
          </Lead>
        )}
      </View>
      <View style={styles.passwordBlock}>
        <GlassField
          kind="newPassword"
          label={t('fields.newPassword')}
          value={model.password}
          onChange={actions.changePassword}
          hasError={model.isPasswordWeakShown}
          isDisabled={isBusy}
          showLabel={t('fields.show')}
          hideLabel={t('fields.hide')}
          maxLength={ACCOUNT_CONFIG.passwordMaxLength}
          autoFocus
          returnKeyType="done"
          onSubmit={model.canSaveNewPassword ? actions.saveNewPassword : actions.leavePassword}
          testID="account-new-password-field"
        />
        <PasswordGuide model={model} />
      </View>
      {model.problem !== null && model.problem.problem !== 'weak-password' ? (
        <FieldMessage message={{ text: problemText(model.problem) }} />
      ) : null}
      <View style={styles.grow} />
      <ActionButton
        label={isBusy ? t('newPassword.saving') : t('newPassword.save')}
        isLoading={model.busy === 'new-password'}
        disabled={!model.canSaveNewPassword}
        disabledLook="off"
        onPress={actions.saveNewPassword}
        testID="account-save-password"
      />
    </View>
  );
}

// --- 22: the gender ----------------------------------------------------------------------------

/**
 * The words of the question the profile's card once asked, with the example the owner kept, and the
 * three answers: two side by side at the same size (buttons.md › Style), the way out in words.
 */
export function GenderStep({ actions }: StepProps) {
  const { t } = useGenderedTranslation('account');
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const isSideBySide = fontScale <= layout.sideBySideMaxFontScale;
  return (
    <View style={styles.stack} testID="account-gender">
      <View style={styles.words}>
        <StepTitle>{t('gender.title')}</StepTitle>
        <Lead>{t('gender.lead')}</Lead>
      </View>
      <View style={[styles.example, { backgroundColor: colors.glassField }]}>
        <AppText variant="footnote" color="muted">
          {t('gender.example')}
        </AppText>
      </View>
      <View style={isSideBySide ? styles.pair : styles.buttons}>
        <ActionButton
          variant="field"
          grows={isSideBySide}
          label={t('gender.male')}
          onPress={() => actions.chooseGender('male')}
          testID="account-gender-male"
        />
        <ActionButton
          variant="field"
          grows={isSideBySide}
          label={t('gender.female')}
          onPress={() => actions.chooseGender('female')}
          testID="account-gender-female"
        />
      </View>
      <ActionButton
        variant="quiet"
        label={t('gender.unspecified')}
        onPress={() => actions.chooseGender(null)}
        testID="account-gender-unspecified"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { flexGrow: 1, rowGap: spacing.md },
  words: { rowGap: spacing.xs },
  buttons: { rowGap: spacing.sm },
  pair: { flexDirection: 'row', columnGap: layout.controlGap },
  ways: { rowGap: spacing.none },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: spacing.xs,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm },
  segments: { flex: 1 },
  dimmed: { opacity: stateOpacity.disabled },
  passwordBlock: { rowGap: spacing.sm },
  guide: { rowGap: spacing.sm },
  hint: { marginHorizontal: spacing.xs },
  forgot: { alignItems: 'flex-end' },
  grow: { flexGrow: 1, minHeight: spacing.sm },
  centred: { alignItems: 'center', rowGap: spacing.sm, paddingTop: spacing.md },
  envelope: {
    width: pieceSizes.accountEnvelope,
    height: pieceSizes.accountEnvelope,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seal: { position: 'absolute' },
  example: { padding: spacing.md, borderRadius: radius.lg },
  envelopeSymbol: { transform: [{ scale: pieceSizes.accountEnvelopeScale }] },
});
