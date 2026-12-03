import { Button as SwiftUIButton, ContextMenu as SwiftUIContextMenu } from '@expo/ui/swift-ui';
import { contentShape, shapes } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import type { ContextMenuProps } from '../types';
import { ReactNativeContent, SwiftUIHost } from './swiftui-host';

/**
 * The system context menu (SwiftUI `contextMenu`): touch and hold the content, it lifts in its own
 * shape (context-menus.md › Ensure that your preview looks good as it animates) and the commands
 * appear beside it, each a label with its SF Symbol (› Represent menu item actions with familiar
 * icons), a destructive one in the system's red (› warn people about context menu items that can
 * destroy data). The content stays React Native: a touch still reaches its own buttons.
 */
export function ContextMenu({
  items,
  previewCornerRadius = 0,
  style,
  testID,
  children,
}: ContextMenuProps) {
  // Nothing to offer: no menu at all (› Hide unavailable menu items, don't dim them).
  if (items.length === 0) {
    return (
      <View style={style} testID={testID}>
        {children}
      </View>
    );
  }
  return (
    <View style={style} testID={testID}>
      <SwiftUIHost size="contentHeight">
        <SwiftUIContextMenu
          modifiers={[
            contentShape(
              shapes.roundedRectangle({ cornerRadius: previewCornerRadius }),
              'contextMenuPreview',
            ),
          ]}
        >
          <SwiftUIContextMenu.Items>
            {items.map((item) => (
              <SwiftUIButton
                key={item.label}
                label={item.label}
                systemImage={item.symbol.ios}
                role={item.isDestructive === true ? 'destructive' : undefined}
                onPress={item.onPress}
                testID={item.testID}
              />
            ))}
          </SwiftUIContextMenu.Items>
          <SwiftUIContextMenu.Trigger>
            <ReactNativeContent height="content">{children}</ReactNativeContent>
          </SwiftUIContextMenu.Trigger>
        </SwiftUIContextMenu>
      </SwiftUIHost>
    </View>
  );
}
