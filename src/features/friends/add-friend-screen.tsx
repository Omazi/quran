import { StyleSheet, View } from 'react-native';

import { useGenderedTranslation } from '@/features/gender';
import { inviteLink, SOCIAL_CONFIG } from '@/domain/social';
import { formatLongDate } from '@/features/home/format-date';
import {
  ActionButton,
  AppText,
  ExampleChip,
  friendShapes,
  layout,
  ProgressIndicator,
  QrCode,
  radius,
  spacing,
  useColors,
  useElevation,
  type IconSymbol,
} from '@/ui';

import { FriendsButtonPair, FriendsPage, FriendsTextField } from './friends-kit';
import { typedInviteCode } from './invite-code-text';
import type { AddFriendActions, AddFriendModel } from './use-friends';

/** A shown code is "ABCD EFGH": the space takes one more character. */
const SHOWN_CODE_LENGTH = SOCIAL_CONFIG.inviteCodeLength + 1;

const SHARE_SYMBOL: IconSymbol = { ios: 'square.and.arrow.up', android: 'share' };
const SCAN_SYMBOL: IconSymbol = { ios: 'qrcode.viewfinder', android: 'qr_code_scanner' };

export interface AddFriendScreenProps {
  model: AddFriendModel;
  actions: AddFriendActions;
}

/**
 * "Ajouter un proche", the sheet of the Proches tab, award redesign (ui-award `friend-add`,
 * approved on 30 November 2026; D94; sheets.md: a focused task, closed by its own button in the
 * bar). In order:
 *
 * - my QR code on its white card, and the one sentence that says who scans it;
 * - « Mon code » in large, one cell per character in two groups of four (the code is read aloud
 *   or copied by hand: each character stands alone), and until when it works;
 * - « Partager » in green (the system's share sheet, activity-views.md, which also copies) and
 *   « Scanner » soft, side by side at the same size (buttons.md › Style: style, not size);
 * - « Avec son code »: the field with the keyboard of a code (text-fields.md › Best practices),
 *   then the button that adds them once the code is whole.
 *
 * No search by name: the owner adds by code and QR code only, so that no one's name can be found.
 * The two buttons stack at large text sizes.
 */
export function AddFriendScreen({ model, actions }: AddFriendScreenProps) {
  const { t, i18n } = useGenderedTranslation('friends');
  const colors = useColors();
  const shadow = useElevation('card');
  const codeIsComplete = typedInviteCode(model.code).length === SOCIAL_CONFIG.inviteCodeLength;
  const code = model.invite?.code ?? null;
  const groups =
    code === null
      ? null
      : [
          code.slice(0, SOCIAL_CONFIG.inviteCodeLength / 2),
          code.slice(SOCIAL_CONFIG.inviteCodeLength / 2),
        ];
  // The code of the demonstration is an example: it links no two phones (D119). It says so, seen
  // and heard, and its note says what the demonstration is instead of « Qui le tape devient ton
  // proche », which it cannot keep.
  const spoken =
    groups === null
      ? t('add.myCode')
      : `${t('add.myCode')}, ${groups.map((group) => [...group].join(' ')).join(', ')}`;
  const codeLabel = model.isDemonstration ? t('card.exampleLabel', { label: spoken }) : spoken;
  return (
    <FriendsPage isUnderBar testID="add-friend">
      <View testID="add-qr" style={styles.qrArea}>
        <View style={[styles.qrCard, { boxShadow: shadow, backgroundColor: colors.card }]}>
          {model.invite === null ? (
            <ProgressIndicator accessibilityLabel={t('add.qrLoading')} />
          ) : (
            <QrCode
              value={inviteLink(model.invite.code)}
              accessibilityLabel={t('add.qrLabel')}
              style={styles.qr}
              testID="add-qr-code"
            />
          )}
        </View>
        <AppText variant="footnote" color="muted" align="center">
          {t('add.qrCaption')}
        </AppText>
      </View>

      <View style={styles.codeArea}>
        <View style={styles.codeTitle} testID="add-my-code-title">
          <AppText variant="subheadEmphasized" color="muted" align="center">
            {t('add.myCode')}
          </AppText>
          {model.isDemonstration ? <ExampleChip label={t('card.example')} /> : null}
        </View>
        <View accessible accessibilityLabel={codeLabel} style={styles.code} testID="add-my-code">
          {groups === null ? (
            <ProgressIndicator accessibilityLabel={t('add.qrLoading')} />
          ) : (
            groups.map((group, index) => (
              <View key={index} style={styles.codeGroup}>
                {[...group].map((character, position) => (
                  <View
                    key={position}
                    style={[styles.cell, { backgroundColor: colors.card, boxShadow: shadow }]}
                  >
                    <AppText variant="title2" color="heading" align="center">
                      {character}
                    </AppText>
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
        {model.invite === null ? null : (
          <AppText variant="footnote" color="muted" align="center">
            {model.isDemonstration
              ? t('demoNote')
              : t('add.myCodeNote', {
                  date: formatLongDate(model.invite.expiresOn, i18n.language),
                })}
          </AppText>
        )}
        <FriendsButtonPair>
          <ActionButton
            variant="filled"
            symbol={SHARE_SYMBOL}
            label={t('add.shareShort')}
            accessibilityLabel={t('add.share')}
            onPress={() =>
              actions.shareInvite((link, shared) => t('add.shareMessage', { link, code: shared }))
            }
            disabled={model.invite === null}
            grows
            testID="add-share"
          />
          <ActionButton
            variant="tonal"
            symbol={SCAN_SYMBOL}
            label={t('add.scanShort')}
            accessibilityLabel={t('add.scan')}
            onPress={actions.scan}
            grows
            testID="add-scan"
          />
        </FriendsButtonPair>
      </View>

      <View style={styles.section}>
        <AppText
          variant="subheadEmphasized"
          color="muted"
          accessibilityRole="header"
          style={styles.heading}
        >
          {t('add.enterTitle')}
        </AppText>
        <FriendsTextField
          label={t('add.enterField')}
          placeholder={t('add.enterPlaceholder')}
          value={model.code}
          onChange={actions.changeCode}
          kind="inviteCode"
          maxLength={SHOWN_CODE_LENGTH}
          onSubmit={actions.submitCode}
          ground="surface"
          testID="add-code"
        />
        <ActionButton
          variant="filled"
          label={t('add.enterSubmit')}
          onPress={actions.submitCode}
          disabled={!codeIsComplete || model.isBusy}
          testID="add-code-submit"
        />
        {model.codeRefusal === null ? null : (
          <AppText variant="footnote" color="muted">
            {t(`refusals.${model.codeRefusal}`)}
          </AppText>
        )}
      </View>
    </FriendsPage>
  );
}

const styles = StyleSheet.create({
  qrArea: { alignItems: 'center', gap: spacing.sm + spacing.xs / 2, paddingTop: spacing.md },
  // The QR code on its white card (`.qr`): its own white margin is the card's inside.
  qrCard: {
    width: friendShapes.qr,
    minHeight: friendShapes.qr,
    borderRadius: radius.m,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qr: { width: '100%' },
  codeArea: { gap: spacing.sm + spacing.xs / 2 },
  codeTitle: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: spacing.sm,
  },
  // Two groups of four, which go on two lines when they do not fit (a small phone, large text).
  code: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: friendShapes.code.groupGap,
    rowGap: spacing.sm,
    direction: 'ltr',
  },
  codeGroup: { flexDirection: 'row', gap: spacing.sm },
  cell: {
    minWidth: friendShapes.code.cell,
    minHeight: friendShapes.code.cellHeight,
    borderRadius: radius.s,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  section: { gap: layout.controlGap, marginTop: spacing.sm },
  heading: { paddingHorizontal: spacing.xs },
});
