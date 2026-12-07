import { useSyncExternalStore } from 'react';

/**
 * Where the account flow opens (docs/design/compte): the choice after the introduction's green
 * button, the e-mail form in one of its modes (the Proches tab, the settings), the pseudo alone
 * (a change in the settings), or the link of an e-mail that opened the app.
 */
export type AccountEntry =
  | {
      readonly kind: 'choice';
      /**
       * The invitation of the first day (D118), titled « Ton jardin est prêt. »; anywhere else
       * (Réglages) the garden may be far along, and the choice says what an account does (D129).
       */
      readonly isInvitation?: boolean;
    }
  /** A tap on "Continuer avec Apple" elsewhere (the Proches tab): the choice, Apple already asked. */
  | { readonly kind: 'provider'; readonly method: 'apple' | 'google' }
  | { readonly kind: 'email'; readonly mode: 'up' | 'in' }
  | { readonly kind: 'pseudo' }
  | { readonly kind: 'link'; readonly url: string };

let current: AccountEntry | null = null;
/** Changes at each opening, so that two openings of the same entry start afresh. */
let opening = 0;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

/** Opens the account flow over whatever screen is showing (one at a time: sheets.md). */
export function openAccountFlow(entry: AccountEntry): void {
  current = entry;
  opening += 1;
  emit();
}

export function closeAccountFlow(): void {
  if (current === null) return;
  current = null;
  emit();
}

export interface AccountFlowRequest {
  readonly entry: AccountEntry | null;
  readonly opening: number;
}

let snapshot: AccountFlowRequest = { entry: null, opening: 0 };

function read(): AccountFlowRequest {
  if (snapshot.entry !== current || snapshot.opening !== opening) {
    snapshot = { entry: current, opening };
  }
  return snapshot;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** What the host shows: the entry asked for, or null when the flow is closed. */
export function useAccountFlowRequest(): AccountFlowRequest {
  return useSyncExternalStore(subscribe, read, read);
}
