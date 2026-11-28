import type { AccountProblem, PseudoAvailability } from '@/domain/account';
import { SocialRuleError } from '@/domain/social';

import type { SupabaseRest } from './supabase-rest';
import { SupabaseRequestError } from './supabase-rest';

/**
 * The profile step of the account (docs/design/compte, states 17 to 21): the first name and the
 * pseudo friends see. Through the functions of
 * supabase/migrations/20261128120000_profile_pseudo.sql (NOT APPLIED to the project yet):
 * `check_pseudo`, `suggest_pseudos`, `save_my_profile`. They answer a real account only: the
 * anonymous account of the phone is refused (`permanent_account_required`).
 */
export interface AccountProfile {
  readonly displayName: string;
  readonly pseudo: string | null;
}

export interface AccountProfileGateway {
  /** The profile of the account, or null when it has none yet. */
  readMine(): Promise<AccountProfile | null>;
  checkPseudo(pseudo: string): Promise<PseudoAvailability>;
  /**
   * Free pseudos made from `base` (state 19), at most three; `word` is a short word in Latin
   * letters in the person's language ("jardin", "garden", "jannah") for one of them.
   */
  suggestPseudos(base: string, word: string): Promise<readonly string[]>;
  /** Saves the first name and the pseudo; `pseudo-taken` when someone was quicker. */
  save(profile: AccountProfile & { readonly pseudo: string }): Promise<void>;
}

/** A profile could not be read or saved: the problem in the words of the screen. */
export class AccountProfileError extends Error {
  readonly problem: AccountProblem;

  constructor(problem: AccountProblem, detail: string) {
    super(`${problem}: ${detail}`);
    this.name = 'AccountProfileError';
    this.problem = problem;
  }
}

const AVAILABILITY: ReadonlySet<string> = new Set(['available', 'taken', 'invalid', 'reserved']);
const PROBLEM_BY_CODE: Readonly<Record<string, AccountProblem>> = {
  pseudo_taken: 'pseudo-taken',
  // Reserved names are refused as "taken" (README, "Besoins en données").
  pseudo_reserved: 'pseudo-taken',
  pseudo_invalid: 'pseudo-invalid',
  too_many_pseudo_checks: 'rate-limited',
};
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function problemOf(error: unknown): AccountProfileError {
  if (error instanceof AccountProfileError) return error;
  if (error instanceof SocialRuleError) {
    const isName = error.reason.startsWith('name-');
    return new AccountProfileError(isName ? 'name-invalid' : 'unknown', error.reason);
  }
  if (error instanceof SupabaseRequestError) {
    if (error.status === 0) return new AccountProfileError('offline', error.message);
    return new AccountProfileError(PROBLEM_BY_CODE[error.code] ?? 'unknown', error.code);
  }
  return new AccountProfileError('unknown', 'unexpected');
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createAccountProfileGateway({
  rest,
  myId,
}: {
  readonly rest: SupabaseRest;
  /** The account id of the phone's session, or null when there is none. */
  readonly myId: () => Promise<string | null>;
}): AccountProfileGateway {
  async function guarded<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw problemOf(error);
    }
  }

  return {
    readMine: () =>
      guarded(async () => {
        const me = await myId();
        if (me === null || !ID_PATTERN.test(me)) return null;
        // `*`: the pseudo column exists once its migration is applied.
        const [row] = await rest.select(`profiles?select=*&id=eq.${me}`);
        if (!isRecord(row) || typeof row.display_name !== 'string') return null;
        return {
          displayName: row.display_name,
          pseudo: typeof row.pseudo === 'string' && row.pseudo !== '' ? row.pseudo : null,
        };
      }),
    checkPseudo: (pseudo) =>
      guarded(async () => {
        const answer = await rest.rpc('check_pseudo', { p_pseudo: pseudo });
        if (typeof answer !== 'string' || !AVAILABILITY.has(answer)) {
          throw new AccountProfileError('unknown', 'check_pseudo: unexpected answer');
        }
        return answer as PseudoAvailability; // checked against AVAILABILITY just above
      }),
    suggestPseudos: (base, word) =>
      guarded(async () => {
        const answer = await rest.rpc('suggest_pseudos', { p_base: base, p_word: word });
        if (!Array.isArray(answer)) return [];
        return answer.filter((item): item is string => typeof item === 'string').slice(0, 3);
      }),
    save: ({ displayName, pseudo }) =>
      guarded(async () => {
        await rest.rpc('save_my_profile', { p_display_name: displayName, p_pseudo: pseudo });
      }),
  };
}
