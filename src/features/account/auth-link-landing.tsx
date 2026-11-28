import { router } from 'expo-router';
import { useEffect } from 'react';

/**
 * Where the links of Supabase's e-mails land as routes (`quranapp://reset-password`,
 * `quranapp://account-confirmed`): the account flow has already caught the link
 * (`AccountFlowHost`, which listens to every link that opens the app), so the route only gives
 * the screen back: the one behind, or the garden after a cold start.
 */
export function AuthLinkLanding() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  return null;
}
