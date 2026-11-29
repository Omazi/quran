import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { SpellingScheme } from '@/domain/transliteration';
import { isSupportedLanguage } from '@/i18n';
import { useAppStore, type PhoneticDisplay } from '@/store';

import { spellingSchemeOf } from './phonetics';

/** The phonetics choices of the reader (D58), and the ways to change them. */
export interface ReaderPhonetics {
  readonly display: PhoneticDisplay;
  readonly wordTap: boolean;
  readonly colours: boolean;
  /** The spelling of the interface language. */
  readonly scheme: SpellingScheme;
  readonly setDisplay: (display: PhoneticDisplay) => void;
  readonly setWordTap: (enabled: boolean) => void;
  readonly setColours: (enabled: boolean) => void;
}

/** Reads the phonetics settings from the store and the spelling from the interface language. */
export function useReaderPhonetics(): ReaderPhonetics {
  const { i18n } = useTranslation();
  const display = useAppStore((state) => state.settings.phoneticDisplay);
  const wordTap = useAppStore((state) => state.settings.phoneticWordTap);
  const colours = useAppStore((state) => state.settings.phoneticColours);
  const setDisplay = useAppStore((state) => state.setPhoneticDisplay);
  const setWordTap = useAppStore((state) => state.setPhoneticWordTap);
  const setColours = useAppStore((state) => state.setPhoneticColours);
  const language = isSupportedLanguage(i18n.language) ? i18n.language : 'en';
  const scheme = spellingSchemeOf(language);
  return useMemo(
    () => ({ display, wordTap, colours, scheme, setDisplay, setWordTap, setColours }),
    [display, wordTap, colours, scheme, setDisplay, setWordTap, setColours],
  );
}
