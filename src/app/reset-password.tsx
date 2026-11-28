import { AuthLinkLanding } from '@/features/account';

/**
 * `quranapp://reset-password`: the link of the "Mot de passe oublié" e-mail. The account flow
 * opens on "Nouveau mot de passe" (or "Ce lien a expiré") over the garden; this route only lands.
 */
export default function ResetPasswordRoute() {
  return <AuthLinkLanding />;
}
