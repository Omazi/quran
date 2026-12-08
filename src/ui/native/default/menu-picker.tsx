import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../components/app-text';
import { getWritingDirection } from '../../direction';
import { layout, menuPickerShape, radius, spacing, stateOpacity } from '../../tokens';
import { useColors, useElevation } from '../../use-colors';
import type { IconSymbol, MenuPickerProps } from '../types';
import { Icon } from './icon';

const CHEVRONS: IconSymbol = { ios: 'chevron.up.chevron.down', android: 'unfold_more' };
const CHECK: IconSymbol = { ios: 'checkmark', android: 'check' };

interface Anchor {
  readonly top: number;
  readonly start: number;
}

/**
 * Android and the web: the same pop-up button (pop-up-buttons.md). The current choice is the title,
 * with the up-and-down chevrons; touched, a menu of the choices opens under it, the current one
 * checked (so the choice is not told by colour alone, accessibility.md › Vision), and closes on a
 * choice or a touch outside. VoiceOver and TalkBack hear the name of the choice and its value.
 */
export function MenuPicker<Value extends string>({
  label,
  options,
  value,
  onChange,
  testID,
}: MenuPickerProps<Value>) {
  const colors = useColors();
  const shadow = useElevation('card');
  const { width: windowWidth } = useWindowDimensions();
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const current = options.find((option) => option.value === value);
  const open = () => {
    const place = (x: number, y: number, width: number, height: number) => {
      const fromLeft = x;
      const start =
        getWritingDirection() === 'rtl' ? Math.max(0, windowWidth - (fromLeft + width)) : fromLeft;
      setAnchor({ top: y + height + menuPickerShape.gap, start });
    };
    // Open at once, then under the title once it is measured (a test renderer never measures).
    setAnchor({ top: 0, start: 0 });
    trigger.current?.measureInWindow(place);
  };
  const choose = (next: Value) => {
    setAnchor(null);
    if (next !== value) onChange(next);
  };
  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: current?.label ?? '' }}
        accessibilityState={{ expanded: anchor !== null }}
        onPress={open}
        testID={testID}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <AppText variant="title2" color="heading" style={styles.title}>
          {current?.label}
        </AppText>
        <Icon symbol={CHEVRONS} textStyle="subhead" color="ink3" />
      </Pressable>
      <Modal
        transparent
        visible={anchor !== null}
        animationType="fade"
        onRequestClose={() => setAnchor(null)}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel={label}
          onPress={() => setAnchor(null)}
          testID={testID === undefined ? undefined : `${testID}-outside`}
        />
        {anchor === null ? null : (
          <View
            accessibilityRole="menu"
            style={[
              styles.menu,
              {
                top: anchor.top,
                start: anchor.start,
                backgroundColor: colors.card,
                boxShadow: shadow,
              },
            ]}
            testID={testID === undefined ? undefined : `${testID}-menu`}
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="menuitem"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => choose(option.value)}
                  testID={testID === undefined ? undefined : `${testID}-${option.value}`}
                  style={({ pressed }) => [
                    styles.item,
                    index > 0 && { borderTopWidth: StyleSheet.hairlineWidth },
                    { borderColor: colors.hairline },
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.check}>
                    {isSelected ? <Icon symbol={CHECK} textStyle="body" color="label" /> : null}
                  </View>
                  <AppText variant="body" style={styles.itemWords}>
                    {option.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    columnGap: spacing.xs,
    minHeight: layout.touchTarget,
  },
  title: { flexShrink: 1 },
  pressed: { opacity: stateOpacity.pressed },
  menu: {
    position: 'absolute',
    minWidth: menuPickerShape.minWidth,
    borderRadius: radius.m,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.md,
    columnGap: spacing.sm,
  },
  check: { width: menuPickerShape.checkWidth, alignItems: 'center' },
  itemWords: { flexShrink: 1 },
});
