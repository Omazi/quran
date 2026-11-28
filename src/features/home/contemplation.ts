import { useSyncExternalStore } from 'react';

import { contrastRatio } from './sky-contrast';

/**
 * Whether the home garden is being contemplated (award review v3, « Contempler », approved by the
 * owner on 28 November 2026). The tab bar is the system's and belongs to the tabs layout: it reads
 * this to hide itself, so that nothing is left but the garden, the sky and a signature.
 */
let isContemplating = false;
const listeners = new Set<() => void>();

export function setContemplating(next: boolean): void {
  if (next === isContemplating) return;
  isContemplating = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while the home garden is contemplated: the tabs layout hides the tab bar. */
export function useIsContemplating(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isContemplating,
    () => false,
  );
}

/**
 * The ink of the signature, read on the colour of the sky where it sits (the bottom of the
 * screen), not on the theme: at sunset the theme is already the night's while the foot of the sky
 * is still light (review 3.2). The candidate with the higher contrast wins.
 */
export function signatureInkOf(skyBottom: string, inks: { dark: string; light: string }): string {
  return contrastRatio(inks.dark, skyBottom) >= contrastRatio(inks.light, skyBottom)
    ? inks.dark
    : inks.light;
}

/**
 * Who the garden is signed for: « Le jardin d'Omar » (elided before a vowel or a mute h in
 * French), « Mon jardin » when the person has no name in the app.
 */
export function signatureKey(name: string | null): {
  key: 'contemplate.mine' | 'contemplate.named' | 'contemplate.namedElided';
  name?: string;
} {
  if (name === null || name.trim() === '') return { key: 'contemplate.mine' };
  const trimmed = name.trim();
  const elides = /^[aeiouyhàâäéèêëîïôöùûüœæ]/i.test(trimmed);
  return { key: elides ? 'contemplate.namedElided' : 'contemplate.named', name: trimmed };
}
