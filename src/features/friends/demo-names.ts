import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { DEMO_GROUP_ID, DEMO_GROUP_NAME, DEMO_NAMES, DEMO_USERS } from '@/data/social';
import type { GroupId, UserId } from '@/domain/social';

/** How the names of the demonstration are written on screen. */
export interface DemoNaming {
  person(userId: UserId, name: string): string;
  group(groupId: GroupId, name: string): string;
}

/** Names as stored: real people, real groups. */
export const AS_STORED: DemoNaming = {
  person: (_userId, name) => name,
  group: (_groupId, name) => name,
};

type DemoKey = keyof typeof DEMO_USERS;
const KEY_OF = new Map<UserId, DemoKey>(
  (Object.keys(DEMO_USERS) as DemoKey[]).map((key) => [DEMO_USERS[key], key]),
);

/**
 * The demonstration's people and group in the language of the app (review of 6 December 2026,
 * bugs 6 and 16): « Famille » was French in every language, « Mostapha » Latin on the Arabic
 * screen, where the validated mockup writes « مصطفى ». The data keeps one name; a name the person
 * changed is theirs and stays as written.
 */
export function demoNaming(translate: (key: string) => string): DemoNaming {
  return {
    person: (userId, name) => {
      const key = KEY_OF.get(userId);
      return key !== undefined && name === DEMO_NAMES[key] ? translate(`demo.${key}`) : name;
    },
    group: (groupId, name) =>
      groupId === DEMO_GROUP_ID && name === DEMO_GROUP_NAME
        ? translate('invitation.exampleGroup')
        : name,
  };
}

/** The naming of the demonstration while it runs, names as stored otherwise. */
export function useDemoNaming(isDemonstration: boolean): DemoNaming {
  const { t, i18n } = useTranslation('friends');
  return useMemo(
    () => (isDemonstration ? demoNaming((key) => t(key)) : AS_STORED),
    // `t` changes with the language.
    [isDemonstration, t, i18n.language],
  );
}
