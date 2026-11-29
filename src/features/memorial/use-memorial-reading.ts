import { useTranslation } from 'react-i18next';

import { useMemorialKhatma } from './use-memorial';

export interface MemorialReading {
  /** « Pour Abdallah », for the reader's title pill; undefined for an ordinary reading. */
  readonly dedication: string | undefined;
  /** Records a page that counted in the reader for the khatma; undefined for an ordinary reading. */
  readonly onPageCounted: ((page: number) => void) | undefined;
}

/**
 * The reader opened from a khatma (« Lire ma part »: `/reader/322?memorial=<id>`): its pill names
 * the person, and each page that counts is recorded in the reader's parts of the khatma (a page
 * outside them changes nothing: `recordMemorialPage`). It counts for the person's own garden as
 * any page read (the mockup's proposal, question 10).
 */
export function useMemorialReading(id: string | undefined): MemorialReading {
  const { t } = useTranslation('memorial');
  const state = useMemorialKhatma(id ?? '');
  if (id === undefined || state.status !== 'ready') {
    return { dedication: undefined, onPageCounted: undefined };
  }
  return {
    dedication: t('reader.dedication', { name: state.model.name }),
    onPageCounted: state.actions.recordPage,
  };
}
