import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { LanguageCode } from '../types/edu';
import type { LocaleMeta, TranslationDictionary } from './types';
import { ar } from './locales/ar';
import { fr } from './locales/fr';
import { en } from './locales/en';
import { kab } from './locales/kab';

export const SUPPORTED_LOCALES: Record<LanguageCode, LocaleMeta> = {
  ar: {
    code: 'ar',
    nativeName: 'العربية',
    shortLabel: 'AR',
    dir: 'rtl',
    intlLocale: 'ar-DZ',
  },
  fr: {
    code: 'fr',
    nativeName: 'Français',
    shortLabel: 'FR',
    dir: 'ltr',
    intlLocale: 'fr-FR',
  },
  en: {
    code: 'en',
    nativeName: 'English',
    shortLabel: 'EN',
    dir: 'ltr',
    intlLocale: 'en-GB',
  },
  kab: {
    code: 'kab',
    nativeName: 'Tamaziɣt',
    shortLabel: 'TAZ',
    dir: 'ltr',
    intlLocale: 'fr-DZ',
  },
};

const DICTIONARIES: Record<LanguageCode, TranslationDictionary> = {
  ar,
  fr,
  en,
  kab,
};

interface I18nContextValue {
  lang: LanguageCode;
  meta: LocaleMeta;
  t: TranslationDictionary;
  setLang: (lang: LanguageCode) => void;
  formatDate: (isoDate: string) => string;
  formatNumber: (value: number, maxFractionDigits?: number) => string;
  formatPercent: (value: number) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = 'edu_organize_lang';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
      if (saved && SUPPORTED_LOCALES[saved]) return saved;
    } catch {
      // ignore storage errors
    }
    return 'ar';
  });

  const meta = SUPPORTED_LOCALES[lang];

  useEffect(() => {
    document.documentElement.lang = lang === 'kab' ? 'kab' : lang;
    document.documentElement.dir = meta.dir;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang, meta.dir]);

  const value = useMemo<I18nContextValue>(() => {
    const t = DICTIONARIES[lang];

    const formatDate = (isoDate: string) => {
      if (!isoDate) return '—';
      const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
      if (Number.isNaN(parsed.getTime())) return isoDate;
      try {
        return new Intl.DateTimeFormat(meta.intlLocale, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(parsed);
      } catch {
        return isoDate;
      }
    };

    const formatNumber = (val: number, maxFractionDigits = 2) => {
      try {
        return new Intl.NumberFormat(meta.intlLocale, {
          maximumFractionDigits: maxFractionDigits,
        }).format(val);
      } catch {
        return String(val);
      }
    };

    const formatPercent = (val: number) => {
      try {
        return new Intl.NumberFormat(meta.intlLocale, {
          style: 'percent',
          maximumFractionDigits: 1,
        }).format(val / 100);
      } catch {
        return `${val}%`;
      }
    };

    return {
      lang,
      meta,
      t,
      setLang: setLangState,
      formatDate,
      formatNumber,
      formatPercent,
    };
  }, [lang, meta]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
