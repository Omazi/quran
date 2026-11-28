import type { MemorizeStep } from '@/domain/memorize';

/** The translation keys of each step: its name and its one-line description. */
export const STEP_COPY: Readonly<Record<MemorizeStep, { name: string; text: string }>> = {
  read: { name: 'steps.read', text: 'steps.readText' },
  gaps: { name: 'steps.gaps', text: 'steps.gapsText' },
  continue: { name: 'steps.continue', text: 'steps.continueText' },
  'which-verse': { name: 'steps.whichVerse', text: 'steps.whichVerseText' },
  'by-heart': { name: 'steps.byHeart', text: 'steps.byHeartText' },
};

/** A step named in an address (`/memorize/1/gaps`), or null. */
export function parseStepParam(value: string | undefined): MemorizeStep | null {
  const steps: readonly MemorizeStep[] = ['read', 'gaps', 'continue', 'which-verse', 'by-heart'];
  return steps.find((step) => step === value) ?? null;
}

/** A surah number named in an address, or null. */
export function parseSurahParam(value: string | undefined): number | null {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 114 ? number : null;
}
