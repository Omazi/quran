import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ACCOUNT_CONFIG,
  isReservedPseudo,
  pseudoFromTyping,
  pseudoProblem,
  type PseudoProblem,
} from '@/domain/account';

/** What the server answers about pseudos (src/data/social/account-profile.ts). */
export interface PseudoChecker {
  checkPseudo(pseudo: string): Promise<'available' | 'taken' | 'invalid' | 'reserved'>;
  suggestPseudos(base: string, word: string): Promise<readonly string[]>;
}

/**
 * Where the pseudo stands (docs/design/compte, states 17 to 21): nothing typed, a rule broken (on
 * the phone, no server), waiting for the server (state 18), free (17), taken with free ones to
 * take instead (19), or the server out of reach (the saving will check).
 */
export type PseudoStatus =
  | { readonly kind: 'empty' }
  | { readonly kind: 'problem'; readonly problem: PseudoProblem }
  | { readonly kind: 'checking' }
  | { readonly kind: 'free' }
  | { readonly kind: 'taken'; readonly suggestions: readonly string[] }
  | { readonly kind: 'check-failed' };

export interface PseudoField {
  readonly pseudo: string;
  readonly status: PseudoStatus;
  change(text: string): void;
  /** Takes a suggestion: it is free, the server just said so. */
  choose(pseudo: string): void;
  /** The saving said "taken" (someone was quicker): back to state 19. */
  markTaken(): void;
}

export interface PseudoFieldOptions {
  readonly checker: PseudoChecker | null;
  readonly initial: string;
  /** The word of the suggestions in the person's language, in Latin letters ("jardin"). */
  readonly suggestionWord: string;
  readonly delayMs?: number;
}

function localStatus(pseudo: string): PseudoStatus | null {
  const problem = pseudoProblem(pseudo);
  if (problem === null) return null;
  return problem.kind === 'empty' ? { kind: 'empty' } : { kind: 'problem', problem };
}

/**
 * The pseudo field of the profile step: the rule is checked on the phone at each key (instant,
 * no call), then the server is asked 400 ms after the last key (README, "Notes pour la
 * construction"). An answer that comes after a newer key is dropped.
 */
export function usePseudoField({
  checker,
  initial,
  suggestionWord,
  delayMs = ACCOUNT_CONFIG.pseudoCheckDelayMs,
}: PseudoFieldOptions): PseudoField {
  const [pseudo, setPseudo] = useState(initial);
  const [status, setStatus] = useState<PseudoStatus>(
    () => localStatus(initial) ?? { kind: 'checking' },
  );
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const suggest = useCallback(
    async (taken: string, id: number) => {
      const suggestions =
        checker === null
          ? []
          : await checker.suggestPseudos(taken, suggestionWord).catch(() => [] as const);
      if (request.current === id) setStatus({ kind: 'taken', suggestions });
    },
    [checker, suggestionWord],
  );

  const ask = useCallback(
    (value: string, wait: number) => {
      request.current += 1;
      const id = request.current;
      if (timer.current !== null) clearTimeout(timer.current);
      const local = localStatus(value);
      if (local !== null) {
        setStatus(local);
        return;
      }
      if (isReservedPseudo(value)) {
        setStatus({ kind: 'taken', suggestions: [] });
        void suggest(value, id);
        return;
      }
      setStatus({ kind: 'checking' });
      if (checker === null) {
        setStatus({ kind: 'check-failed' });
        return;
      }
      timer.current = setTimeout(() => {
        checker.checkPseudo(value).then(
          (answer) => {
            if (request.current !== id) return;
            if (answer === 'available') setStatus({ kind: 'free' });
            else if (answer === 'invalid') setStatus({ kind: 'check-failed' });
            else {
              setStatus({ kind: 'taken', suggestions: [] });
              void suggest(value, id);
            }
          },
          () => {
            if (request.current === id) setStatus({ kind: 'check-failed' });
          },
        );
      }, wait);
    },
    [checker, suggest],
  );

  // The first pseudo offered (from the first name) is checked at once.
  const initialPseudo = useRef(initial);
  useEffect(() => {
    ask(initialPseudo.current, 0);
    return () => {
      request.current += 1;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [ask]);

  return {
    pseudo,
    status,
    change: (text) => {
      const value = pseudoFromTyping(text);
      setPseudo(value);
      ask(value, delayMs);
    },
    choose: (value) => {
      request.current += 1;
      if (timer.current !== null) clearTimeout(timer.current);
      setPseudo(value);
      setStatus({ kind: 'free' });
    },
    markTaken: () => {
      request.current += 1;
      const id = request.current;
      setStatus({ kind: 'taken', suggestions: [] });
      void suggest(pseudo, id);
    },
  };
}
