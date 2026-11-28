import { AuthLinkLanding } from '@/features/account';

/**
 * `quranapp://account-confirmed`: the link that confirms an address, when "Confirm email" is on
 * in the dashboard. The account flow continues with the profile; this route only lands.
 */
export default function AccountConfirmedRoute() {
  return <AuthLinkLanding />;
}
