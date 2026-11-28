/**
 * The numbers of the account (docs/design/compte/README.md, decisions of the owner of
 * 28 November 2026). The server keeps the same values in its own checks
 * (supabase/migrations/20261128120000_profile_pseudo.sql): changing one here means changing it
 * there, and in the Supabase dashboard for the password (Authentication › Policies).
 */
export const ACCOUNT_CONFIG = Object.freeze({
  /** Owner: "le mot de passe, 8 caractères au moins" (Supabase accepts 6 by default). */
  passwordMinLength: 8,
  /** Supabase Auth refuses longer passwords (bcrypt reads 72 bytes at most). */
  passwordMaxLength: 72,
  /** A password at least this long is "strong" with one digit or symbol. */
  passwordStrongLength: 12,
  /** A pseudo: 3 to 20 characters (`^[a-z][a-z0-9._]{2,19}$`). */
  pseudoMinLength: 3,
  pseudoMaxLength: 20,
  /** The first suggestion leaves room for a suffix the server adds ("_27", ".jardin"). */
  pseudoBaseMaxLength: 14,
  /** How long the field waits after the last key before asking the server (state 18). */
  pseudoCheckDelayMs: 400,
  /** The free pseudos offered when the one typed is taken (state 19). */
  pseudoSuggestionCount: 3,
  /** "Renvoyer le lien dans 0:45": the wait between two links sent to the same address. */
  resendDelaySeconds: 60,
});
