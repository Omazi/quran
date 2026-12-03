import { View } from 'react-native';

import type { ContextMenuProps } from '../types';

/**
 * Android and the web: no context menu yet. The content is shown as it is; its commands stay
 * reachable where the caller also offers them (the item's page, the screen reader's actions), as
 * context-menus.md › Best practices asks of every context menu.
 */
export function ContextMenu({ style, testID, children }: ContextMenuProps) {
  return (
    <View style={style} testID={testID}>
      {children}
    </View>
  );
}
