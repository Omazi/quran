import { useGenderedTranslation } from '@/features/gender';
import { ContentState, type IconSymbol } from '@/ui';

import { FriendsPage } from './friends-kit';

const FAILED_SYMBOL: IconSymbol = { ios: 'person.2', android: 'group' };

/**
 * While the data comes: the shared state's activity indicator (`ContentState`, D88), on the sky of
 * the tab's pages so that nothing flashes grey before the page. With the demonstration it lasts a
 * moment.
 */
export function FriendsLoading({ testID }: { testID?: string }) {
  const { t } = useGenderedTranslation('friends');
  return (
    <FriendsPage isBare testID={testID}>
      <ContentState kind="loading" accessibilityLabel={t('loading')} />
    </FriendsPage>
  );
}

/** Nothing to show: the shared empty state (D88), with what happened and what to expect. */
export function FriendsUnavailable({
  title,
  description,
  testID,
}: {
  title: string;
  description: string;
  testID?: string;
}) {
  return (
    <FriendsPage isBare testID={testID}>
      <ContentState kind="error" title={title} text={description} symbol={FAILED_SYMBOL} />
    </FriendsPage>
  );
}
