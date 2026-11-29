import type { UnderstandingEntry } from '@/domain/understanding';

/**
 * The summaries of "Comprendre ce passage" (D56): why a surah or its verses came down, and the
 * story a passage belongs to. Written by the team from classical Arabic sources (al-Wahidi,
 * Ibn Kathir) with exact references, and shown only once the qualified person has reviewed them.
 *
 * EMPTY ON PURPOSE: no summary has been reviewed yet, so the screen says « Ce résumé est en cours
 * de relecture. » for every passage. Read ./CONTRIBUTING.md before adding an entry. Never paste a
 * text that is not the team's own, and never mark an entry reviewed on someone else's behalf.
 */
export const UNDERSTANDING_ENTRIES: readonly UnderstandingEntry[] = [];
