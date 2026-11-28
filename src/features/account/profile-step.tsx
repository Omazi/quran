import type { TFunction } from 'i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ACCOUNT_CONFIG } from '@/domain/account';
import { SOCIAL_CONFIG } from '@/domain/social';
import { previewGardenState, GardenScene } from '@/features/garden';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  Avatar,
  FieldMessage,
  GlassChip,
  GlassFieldGroup,
  GlassInlineField,
  Icon,
  pieceSizes,
  radius,
  spacing,
  useColors,
  type IconSymbol,
} from '@/ui';

import { useProblemText, type StepProps } from './account-steps';
import type { PseudoField, PseudoStatus } from './use-pseudo-field';

const FREE: IconSymbol = { ios: 'checkmark', android: 'check' };
const ALERT: IconSymbol = { ios: 'exclamationmark.circle', android: 'error' };
/** The new garden of the preview: bare earth and the seed (the account protects this one). */
const NEW_GARDEN = previewGardenState({ hizbCompleted: 0 });

function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  return first === undefined ? '?' : first.toLocaleUpperCase();
}

function isProblem(status: PseudoStatus): boolean {
  return status.kind === 'problem' || status.kind === 'taken';
}

/**
 * "Ce que verront tes proches" (states 17 to 21): the preview of what friends see (the initial,
 * the first name, the pseudo, the new garden), the first name and the pseudo in one group, and
 * under it the live answer about the pseudo. The rule is checked on the phone at each key; the
 * server says whether it is free 400 ms after the last one (text-fields.md › Best practices: a
 * user name is validated before people leave the field). Continue lights up once it is free.
 */
export function ProfileStep({
  model,
  actions,
  field,
}: StepProps & { readonly field: PseudoField }) {
  const { t } = useGenderedTranslation('account');
  const problemText = useProblemText();
  const colors = useColors();
  const isChange = model.step.name === 'profile' && model.step.mode === 'change';
  const isBusy = model.busy === 'profile';
  const { status, pseudo } = field;
  const name = model.firstName.trim();
  const canContinue =
    !isBusy && name !== '' && (status.kind === 'free' || status.kind === 'check-failed');
  const save = async () => {
    if (!canContinue) return;
    const isSaved = await actions.saveProfile(pseudo);
    if (!isSaved) field.markTaken();
  };
  return (
    <View style={styles.stack} testID="account-profile">
      <AppText variant="title1" color="heading" accessibilityRole="header">
        {t(isChange ? 'profile.changeTitle' : 'profile.title')}
      </AppText>
      <View
        accessible
        accessibilityLabel={t('profile.preview', { name, pseudo })}
        style={[
          styles.preview,
          { backgroundColor: colors.glassField, borderColor: colors.glassFieldEdge },
        ]}
      >
        <Avatar content={{ initial: initialOf(name) }} color="self" size="large" />
        <View style={styles.previewWords}>
          <AppText variant="headline" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="subhead" color="muted" numberOfLines={1} style={styles.latin}>
            {`@${pseudo}`}
          </AppText>
        </View>
        <View style={styles.miniGarden}>
          <GardenScene state={NEW_GARDEN} size="fill" />
        </View>
      </View>
      <GlassFieldGroup>
        <GlassInlineField
          kind="name"
          label={t('profile.nameLabel')}
          value={model.firstName}
          onChange={actions.changeFirstName}
          maxLength={SOCIAL_CONFIG.nameMaxLength}
          isDisabled={isBusy}
          returnKeyType="next"
          testID="account-first-name"
        />
        <GlassInlineField
          kind="pseudo"
          label={t('profile.pseudoLabel')}
          prefix="@"
          value={pseudo}
          onChange={field.change}
          // A few characters past the rule, so that "20 caractères au plus" can be said.
          maxLength={ACCOUNT_CONFIG.pseudoMaxLength + 1}
          hasError={isProblem(status)}
          isDisabled={isBusy}
          autoFocus={!isChange}
          returnKeyType="done"
          onSubmit={() => void save()}
          trailing={<PseudoState status={status} />}
          isLast
          testID="account-pseudo"
        />
      </GlassFieldGroup>
      <PseudoAnswer status={status} pseudo={pseudo} onChoose={field.choose} />
      {model.profileProblem === null ? null : (
        <FieldMessage message={{ text: problemText(model.profileProblem) }} />
      )}
      <View style={styles.grow} />
      <ActionButton
        label={isBusy ? t('profile.saving') : t(isChange ? 'profile.save' : 'profile.next')}
        isLoading={isBusy}
        disabled={!canContinue}
        disabledLook="off"
        onPress={() => void save()}
        testID="account-profile-continue"
      />
    </View>
  );
}

/** The state of the pseudo at the end of its row: a tick, the activity indicator, an alert. */
function PseudoState({ status }: { status: PseudoStatus }) {
  const { t } = useGenderedTranslation('account');
  const colors = useColors();
  if (status.kind === 'checking') return <ActivityIndicator color={colors.muted} />;
  if (status.kind === 'free') {
    return <Icon symbol={FREE} color="meterStrong" accessibilityLabel={t('profile.statusFree')} />;
  }
  if (isProblem(status)) {
    return (
      <Icon symbol={ALERT} color="accountError" accessibilityLabel={t('profile.statusProblem')} />
    );
  }
  return null;
}

/** The line under the group: free (17), checking (18), taken and its suggestions (19), a rule (20, 21). */
function PseudoAnswer({
  status,
  pseudo,
  onChoose,
}: {
  status: PseudoStatus;
  pseudo: string;
  onChoose: (pseudo: string) => void;
}) {
  const { t } = useGenderedTranslation('account');
  const rules = (
    <AppText variant="footnote" color="muted" style={styles.indent}>
      {t('profile.rules')}
    </AppText>
  );
  switch (status.kind) {
    case 'free':
      return (
        <View style={styles.answer} accessibilityLiveRegion="polite">
          <AppText variant="subheadEmphasized" color="actionTint" style={styles.indent}>
            {t('profile.free', { pseudo })}
          </AppText>
          {rules}
        </View>
      );
    case 'checking':
      return (
        <View style={styles.answer}>
          <AppText variant="footnote" color="muted" style={styles.indent}>
            {t('profile.checking')}
          </AppText>
          {rules}
        </View>
      );
    case 'empty':
      return rules;
    case 'check-failed':
      return (
        <View style={styles.answer}>
          <AppText variant="footnote" color="muted" style={styles.indent}>
            {t('profile.checkFailed')}
          </AppText>
          {rules}
        </View>
      );
    case 'taken':
      return (
        <View style={styles.answer}>
          <FieldMessage
            message={{
              text: t(status.suggestions.length > 0 ? 'profile.taken' : 'profile.takenAlone', {
                pseudo,
              }),
            }}
          />
          {status.suggestions.length === 0 ? null : (
            <View style={styles.chips}>
              {status.suggestions.map((suggestion) => (
                <GlassChip
                  key={suggestion}
                  label={`@${suggestion}`}
                  accessibilityLabel={t('profile.choose', { pseudo: suggestion })}
                  onPress={() => onChoose(suggestion)}
                  testID={`account-suggestion-${suggestion}`}
                />
              ))}
            </View>
          )}
        </View>
      );
    case 'problem':
      return <FieldMessage message={{ text: problemWords(status, t) }} />;
  }
}

function problemWords(status: Extract<PseudoStatus, { kind: 'problem' }>, t: TFunction): string {
  const { problem } = status;
  switch (problem.kind) {
    case 'forbidden-character':
      if (problem.character === '-') return t('profile.forbiddenDash');
      if (problem.character === ' ') return t('profile.forbiddenSpace');
      return t('profile.forbidden', { character: problem.character });
    case 'must-start-with-letter':
      return t('profile.startWithLetter');
    case 'too-short':
      return t('profile.short', { count: problem.missing });
    case 'too-long':
      return t('profile.tooLong');
    case 'empty':
      return t('profile.rules');
  }
}

const styles = StyleSheet.create({
  stack: { flexGrow: 1, rowGap: spacing.md },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: pieceSizes.accountFieldEdge,
  },
  previewWords: { flex: 1 },
  miniGarden: {
    width: pieceSizes.accountPreviewGardenWidth,
    height: pieceSizes.accountPreviewGardenHeight,
    overflow: 'hidden',
    borderRadius: radius.sm,
  },
  latin: { writingDirection: 'ltr' },
  indent: { marginHorizontal: spacing.xs },
  answer: { rowGap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grow: { flexGrow: 1, minHeight: spacing.sm },
});
