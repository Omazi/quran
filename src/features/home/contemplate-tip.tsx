import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useGenderedTranslation } from '@/features/gender';
import type { KeyValueStorage } from '@/store';
import { AppText, GlassSurface, Icon, layout, spacing } from '@/ui';

import { TIP_MOTION, CONTEMPLATE_TIP, HOME_SYMBOLS } from './config';

/** The device's storage, loaded when needed (the tests give none: no tip). */
function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

/**
 * Whether the tip shows now (rendu 4.12; offering-help.md › Creating tips: only for those who have
 * not used the feature, once): unknown while the storage answers, so it never flashes for someone
 * who has seen it. Seen as soon as it shows; retired by contemplating, a touch, or its time.
 */
export function useContemplateTip(
  isEligible: boolean,
  given?: KeyValueStorage,
): {
  readonly isShown: boolean;
  /** The tip is about to rise (it waits its delay, or the device has not said yet if it was seen). */
  readonly isDue: boolean;
  readonly retire: () => void;
} {
  const [storage] = useState(() => given ?? deviceStorageOrNull());
  const [state, setState] = useState<'unknown' | 'waiting' | 'shown' | 'done'>('unknown');
  useEffect(() => {
    if (storage === null) return undefined;
    let isCurrent = true;
    storage.getItem(CONTEMPLATE_TIP.storageKey).then(
      (value) => {
        if (isCurrent) setState(value === null ? 'waiting' : 'done');
      },
      // A device that cannot say: no tip, as before, and nothing left due.
      () => {
        if (isCurrent) setState('done');
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [storage]);
  useEffect(() => {
    if (state !== 'waiting' || !isEligible) return undefined;
    const timer = setTimeout(() => {
      setState('shown');
      storage?.setItem(CONTEMPLATE_TIP.storageKey, '1').catch(() => undefined);
    }, CONTEMPLATE_TIP.delayMs);
    return () => clearTimeout(timer);
  }, [state, isEligible, storage]);
  useEffect(() => {
    if (state !== 'shown') return undefined;
    const timer = setTimeout(() => setState('done'), CONTEMPLATE_TIP.visibleMs);
    return () => clearTimeout(timer);
  }, [state]);
  const retire = useCallback(() => {
    setState((was) => {
      if (was === 'waiting')
        storage?.setItem(CONTEMPLATE_TIP.storageKey, '1').catch(() => undefined);
      return 'done';
    });
  }, [storage]);
  const isDue = storage !== null && isEligible && (state === 'unknown' || state === 'waiting');
  return { isShown: state === 'shown' && isEligible, isDue, retire };
}

export interface ContemplateTipProps {
  readonly top: number;
  readonly appearance: 'light' | 'dark';
  readonly veil: number;
  readonly isMotionReduced: boolean;
  readonly onDismiss: () => void;
}

/**
 * The hint-style tip under the header (rendu 4.12; offering-help.md › Creating tips: a hint-style
 * tip when it is not tied to a control, one sentence, its symbol): a glass capsule with the hand
 * that holds, « Appuie longuement sur ton jardin pour le contempler ». A touch retires it. It
 * fades in and out (animate skill › 7: a message that appears needs no travel).
 */
export function ContemplateTip({
  top,
  appearance,
  veil,
  isMotionReduced,
  onDismiss,
}: ContemplateTipProps) {
  const { t } = useGenderedTranslation('home');
  const entering = FadeIn.duration(isMotionReduced ? TIP_MOTION.fadeMs : TIP_MOTION.popMs);
  return (
    <Animated.View
      style={[styles.place, { top }]}
      entering={entering}
      exiting={FadeOut.duration(TIP_MOTION.fadeMs)}
      testID="home-contemplate-tip"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('contemplate.tip')}
        onPress={onDismiss}
        style={styles.press}
      >
        <GlassSurface appearance={appearance} shape="capsule" veil={veil} style={styles.tip}>
          <Icon symbol={HOME_SYMBOLS.hold} textStyle="headline" color="heading" />
          <AppText variant="footnote" emphasized color="heading" style={styles.text}>
            {t('contemplate.tip')}
          </AppText>
        </GlassSurface>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', start: layout.screenMargin, end: layout.screenMargin },
  press: { minHeight: layout.touchTarget },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.md,
    minHeight: layout.touchTarget,
    paddingVertical: spacing.sm,
    paddingStart: spacing.md,
    paddingEnd: spacing.lg,
  },
  text: { flexShrink: 1 },
});
