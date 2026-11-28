import { ACCOUNT_CONFIG } from './config';

/**
 * The password of an e-mail account (docs/design/compte, states 03, 04, 07, 15). The rule shown
 * under the field: 8 characters at least, with a digit or a symbol (owner, 28 November 2026).
 * The same rule must be set in the Supabase dashboard, which refuses a weaker password itself
 * (`weak_password`): the phone only says it earlier.
 */

/** The gauge under the field: nothing typed, then three bars (`Trop faible`, `Correct`, `Solide`). */
export type PasswordStrength = 'empty' | 'weak' | 'fair' | 'strong';

const DIGIT = /[0-9]/;
const LOWER = /\p{Ll}/u;
const UPPER = /\p{Lu}/u;
/** Anything that is neither a letter nor an ASCII digit: punctuation, a space, an Arabic digit. */
const SYMBOL = /[^\p{L}0-9]/u;

function length(password: string): number {
  return Array.from(password).length;
}

export function meetsPasswordRule(password: string): boolean {
  if (typeof password !== 'string') {
    throw new TypeError(`Invalid password: expected text, got ${typeof password}`);
  }
  const count = length(password);
  return (
    count >= ACCOUNT_CONFIG.passwordMinLength &&
    count <= ACCOUNT_CONFIG.passwordMaxLength &&
    (DIGIT.test(password) || SYMBOL.test(password))
  );
}

/**
 * How strong the password looks. Below the rule it is too weak, whatever it contains. Above it,
 * "strong" when it is long (12 characters) or mixes three kinds of characters (small letters,
 * capitals, digits, symbols); "fair" otherwise. A guide for the person, not a measure of entropy:
 * the server keeps its own rule.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (password === '') return 'empty';
  if (!meetsPasswordRule(password)) return 'weak';
  const kinds = [LOWER, UPPER, DIGIT, SYMBOL].filter((kind) => kind.test(password)).length;
  return length(password) >= ACCOUNT_CONFIG.passwordStrongLength || kinds >= 3 ? 'strong' : 'fair';
}
