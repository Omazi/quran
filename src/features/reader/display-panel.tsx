import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import type { PhoneticDisplay } from '@/store';
import {
  AppText,
  GlassSurface,
  Icon,
  fontFamily,
  glassVeilMinimum,
  layout,
  readerShapes,
  spacing,
  stateOpacity,
  useAppearance,
  useColorValues,
  type IconSymbol,
} from '@/ui';

import { READER_CONFIG } from './config';
import { TextSizeRow, type TextSizeRowProps } from './reader-chrome';

const CHECK_SYMBOL: IconSymbol = { ios: 'checkmark', android: 'check' };
/** The width of the panel (`.menu`: 296 points), never wider than the screen allows. */
const PANEL_WIDTH = 296;
const OPTION_HEIGHT = 58;
const TILE = 36;
const TILE_RADIUS = 11;
/** The Arabic letter and the Latin letters of the three tiles (`.opt .ic`). */
const ARABIC_SAMPLE = 'ع';
const LATIN_SAMPLE = 'Aa';
const DUO_LATIN = 'a';

interface DisplayOption {
  readonly value: PhoneticDisplay;
  readonly key: 'arabic' | 'arabicPhonetic' | 'phonetic';
}

const OPTIONS: readonly DisplayOption[] = [
  { value: 'arabic', key: 'arabic' },
  { value: 'arabic-phonetic', key: 'arabicPhonetic' },
  { value: 'phonetic', key: 'phonetic' },
];

export interface DisplayPanelProps extends TextSizeRowProps {
  display: PhoneticDisplay;
  wordTap: boolean;
  colours: boolean;
  onChooseDisplay: (display: PhoneticDisplay) => void;
  onWordTapChange: (enabled: boolean) => void;
  onColoursChange: (enabled: boolean) => void;
  top: number;
  isMotionReduced: boolean;
}

/**
 * The panel under the "Tт" button (maquette phonétique, shot 01): what the page shows — the
 * Arabic, the Arabic with the phonetics, the phonetics alone — as three rows with a check
 * (menus.md › Toggled items: a checkmark for the chosen one); the tap on a word and the colour of
 * the hard sounds as two switches (toggles.md › Best practices); the text size last. A popover of
 * a few related choices (popovers.md › Use a popover to expose a small amount of functionality):
 * it stays open while the person tries them, and closes with a tap on the page.
 */
export function DisplayPanel({
  display,
  wordTap,
  colours,
  onChooseDisplay,
  onWordTapChange,
  onColoursChange,
  top,
  isMotionReduced,
  ...size
}: DisplayPanelProps) {
  const { t } = useTranslation('reader');
  const values = useColorValues();
  const appearance = useAppearance();
  return (
    <Animated.View
      entering={isMotionReduced ? undefined : FadeIn.duration(READER_CONFIG.sizePanelMs)}
      exiting={isMotionReduced ? undefined : FadeOut.duration(READER_CONFIG.sizePanelMs)}
      style={[styles.room, { top }]}
      testID="reader-text-size-panel"
    >
      <GlassSurface
        appearance={appearance}
        shape="panel"
        veil={glassVeilMinimum.panel[appearance]}
        style={styles.panel}
      >
        <View accessibilityRole="radiogroup" accessibilityLabel={t('phonetics.menuTitle')}>
          <View style={styles.heading}>
            <AppText variant="footnoteEmphasized" color="inkSecondary">
              {t('phonetics.menuTitle')}
            </AppText>
          </View>
          {OPTIONS.map((option, index) => (
            <OptionRow
              key={option.value}
              option={option}
              isChosen={option.value === display}
              hasDivider={index > 0}
              onPress={() => onChooseDisplay(option.value)}
            />
          ))}
        </View>
        <View style={[styles.divider, { backgroundColor: values.glassDivider }]} />
        <SwitchLine
          title={t('phonetics.wordTap.title')}
          detail={t('phonetics.wordTap.detail')}
          value={wordTap}
          onChange={onWordTapChange}
          testID="reader-phonetic-word-tap"
        />
        <SwitchLine
          title={t('phonetics.colours.title')}
          detail={t('phonetics.colours.detail')}
          letters={t('phonetics.colours.letters')}
          value={colours}
          onChange={onColoursChange}
          testID="reader-phonetic-colours"
        />
        <View style={[styles.divider, { backgroundColor: values.glassDivider }]} />
        <View style={styles.sizeRow}>
          <TextSizeRow {...size} />
        </View>
      </GlassSurface>
    </Animated.View>
  );
}

function OptionTile({ value, isChosen }: { value: PhoneticDisplay; isChosen: boolean }) {
  const values = useColorValues();
  const ink = isChosen ? values.actionTint : values.ink;
  const arabic = (size: number) => (
    <Text style={[styles.tileArabic, { color: ink, fontSize: size, lineHeight: size * 1.9 }]}>
      {ARABIC_SAMPLE}
    </Text>
  );
  return (
    <View
      style={[styles.tile, { backgroundColor: isChosen ? values.actionTonal : values.glassTrack }]}
    >
      {value === 'arabic' ? arabic(21) : null}
      {value === 'arabic-phonetic' ? (
        <View style={styles.duo}>
          {arabic(17)}
          <Text style={[styles.tileLatinSmall, { color: ink }]}>{DUO_LATIN}</Text>
        </View>
      ) : null}
      {value === 'phonetic' ? (
        <Text style={[styles.tileLatin, { color: ink }]}>{LATIN_SAMPLE}</Text>
      ) : null}
    </View>
  );
}

function OptionRow({
  option,
  isChosen,
  hasDivider,
  onPress,
}: {
  option: DisplayOption;
  isChosen: boolean;
  hasDivider: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation('reader');
  const values = useColorValues();
  const title = t(`phonetics.display.${option.key}.title`);
  const detail = t(`phonetics.display.${option.key}.detail`);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isChosen }}
      accessibilityLabel={`${title}, ${detail}`}
      onPress={onPress}
      testID={`reader-display-${option.value}`}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
    >
      {hasDivider ? (
        <View style={[styles.optionDivider, { backgroundColor: values.glassDivider }]} />
      ) : null}
      <OptionTile value={option.value} isChosen={isChosen} />
      <View style={styles.texts}>
        <AppText variant="headline" color="ink" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="footnote" color="inkSecondary" numberOfLines={2}>
          {detail}
        </AppText>
      </View>
      {isChosen ? <Icon symbol={CHECK_SYMBOL} textStyle="headline" color="actionTint" /> : null}
    </Pressable>
  );
}

function SwitchLine({
  title,
  detail,
  letters,
  value,
  onChange,
  testID,
}: {
  title: string;
  detail: string;
  /** The hard letters drawn in their gold before the detail. */
  letters?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID: string;
}) {
  const values = useColorValues();
  return (
    <View style={styles.switchLine}>
      <View style={styles.texts} accessible={false}>
        <AppText variant="subhead" color="ink">
          {title}
        </AppText>
        <AppText variant="footnote" color="inkSecondary">
          {letters === undefined ? null : (
            <Text style={[styles.letters, { color: values.phoneticHard }]}>{`${letters} `}</Text>
          )}
          {detail}
        </AppText>
      </View>
      <Switch
        accessibilityLabel={title}
        accessibilityHint={detail}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: values.action, false: values.glassTrack }}
        thumbColor={values.onAction}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  room: { position: 'absolute', end: readerShapes.glassSideInset - spacing.xs / 2 },
  panel: {
    width: PANEL_WIDTH,
    maxWidth: '100%',
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm + 2,
  },
  heading: { paddingHorizontal: spacing.lg - spacing.xs, paddingTop: spacing.sm, paddingBottom: 6 },
  option: {
    minHeight: Math.max(OPTION_HEIGHT, layout.touchTarget),
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + spacing.xs,
    paddingStart: spacing.md - 2,
    paddingEnd: spacing.md + 2,
  },
  optionDivider: {
    position: 'absolute',
    top: 0,
    start: spacing.md - 2 + TILE + spacing.sm + spacing.xs,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: TILE_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileArabic: { fontFamily: fontFamily.quran, textAlign: 'center' },
  tileLatin: { fontSize: 14.5, fontWeight: '600' },
  tileLatinSmall: { fontSize: 12, fontWeight: '600' },
  duo: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  texts: { flex: 1, minWidth: 0 },
  letters: { fontWeight: '600', letterSpacing: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 6 },
  switchLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + spacing.xs,
    minHeight: layout.touchTarget + spacing.sm,
    paddingStart: spacing.lg - spacing.xs,
    paddingEnd: spacing.md + 2,
    paddingVertical: spacing.xs,
  },
  sizeRow: { paddingHorizontal: spacing.sm + spacing.xs, alignItems: 'center' },
  pressed: { opacity: stateOpacity.pressed },
});
