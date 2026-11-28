/**
 * The rules of a person's account that need no server (docs/design/compte): the password rule
 * and its gauge, the pseudo rule, the first pseudo offered, and what can go wrong when signing in
 * or up. Pure TypeScript.
 */
export { ACCOUNT_CONFIG } from './config';
export { meetsPasswordRule, passwordStrength, type PasswordStrength } from './password';
export {
  isReservedPseudo,
  pseudoBaseFromName,
  pseudoFromTyping,
  pseudoProblem,
  RESERVED_PSEUDOS,
  type PseudoProblem,
} from './pseudo';
export {
  ACCOUNT_PROBLEMS,
  type AccountProblem,
  type PseudoAvailability,
  type SignInMethod,
} from './problems';
