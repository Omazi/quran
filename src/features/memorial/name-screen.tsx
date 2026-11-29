import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MemorialRefusalError, MEMORIAL_CONFIG } from '@/domain/memorial';
import type { Gender } from '@/domain/shared/gender';
import { useGenderedTranslation } from '@/features/gender';
import {
  ActionButton,
  AppText,
  GlassField,
  SegmentedChoice,
  spacing,
  type ChoiceOption,
} from '@/ui';

import {
  Blessing,
  Emblem,
  FIRST_GARDEN_STEP,
  MemorialBar,
  MemorialCard,
  MemorialScene,
} from './memorial-kit';
import { useMemorialSky } from './memorial-sky';

/**
 * How much of the glass's tint lies over the garden behind the form. The mockup's `.92` is a blur
 * that keeps the garden's shapes; a plain tint that thick hides it, so a lighter one (D59).
 */
const FORM_VEIL = 0.75;

/**
 * Before the garden is born: who the khatma is for (mockup screen 3, `03-son-prenom`). The name
 * is written large above as it is typed, and « Il / Elle » agrees the sentences and the Arabic
 * formula. The emblem, the date and the way of reading of the mockup's screens 4 and 5 are not in
 * the approved set: the khatma is shared, in juz or hizb, with the emblem of the drop (D59).
 */
export function MemorialNameScreen({
  onCreate,
}: {
  /** Makes the khatma; throws `MemorialRefusalError` for a name the rules refuse. */
  onCreate: (name: string, gender: Gender) => void;
}) {
  const { t } = useGenderedTranslation('memorial');
  const sky = useMemorialSky();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [error, setError] = useState<string | null>(null);
  const options: readonly ChoiceOption<Gender>[] = [
    { value: 'male', label: t('name.male') },
    { value: 'female', label: t('name.female') },
  ];
  const create = () => {
    try {
      onCreate(name, gender);
    } catch (caught) {
      if (caught instanceof MemorialRefusalError) setError(t(`name.errors.${caught.reason}`));
      else throw caught;
    }
  };
  return (
    <MemorialScene sky={sky} gardenStep={FIRST_GARDEN_STEP} veil={FORM_VEIL} testID="memorial-name">
      <MemorialBar appearance={sky.appearance} />
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              style={styles.header}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Emblem textStyle="largeTitle" />
              <AppText variant="largeTitle" color="heading" align="center" numberOfLines={2}>
                {name.trim()}
              </AppText>
              <Blessing gender={gender} align="center" />
            </View>
            <MemorialCard appearance={sky.appearance}>
              <View style={styles.form}>
                <AppText variant="title2" color="heading">
                  {t('name.title')}
                </AppText>
                <GlassField
                  label={t('name.field')}
                  value={name}
                  onChange={(text) => {
                    setName(text);
                    setError(null);
                  }}
                  kind="name"
                  maxLength={MEMORIAL_CONFIG.nameMaxLength}
                  hasError={error !== null}
                  message={error === null ? undefined : { text: error }}
                  returnKeyType="done"
                  testID="memorial-name-field"
                />
                <AppText variant="footnote" color="muted">
                  {t('name.gender')}
                </AppText>
                <SegmentedChoice
                  label={t('name.genderLabel')}
                  options={options}
                  value={gender}
                  onChange={setGender}
                  testID="memorial-name-gender"
                />
                <AppText variant="footnote" color="muted">
                  {t('name.why', { context: gender })}
                </AppText>
                <ActionButton
                  label={t('name.continue')}
                  onPress={create}
                  testID="memorial-name-create"
                />
              </View>
            </MemorialCard>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </MemorialScene>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'space-between' },
  header: {
    alignItems: 'center',
    paddingTop: spacing.xxl,
    rowGap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  form: { rowGap: spacing.md },
});
