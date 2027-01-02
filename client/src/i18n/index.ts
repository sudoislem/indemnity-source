import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import fr from './locales/fr';
import ar from './locales/ar';
import type { Language } from '../types';

export const supportedLanguages: Language[] = ['en', 'fr', 'ar'];
export const rtlLanguages: Language[] = ['ar'];

function storedLanguage(): Language {
  try {
    const saved = window.localStorage.getItem('indemnity_lang');
    return supportedLanguages.includes(saved as Language) ? (saved as Language) : 'fr';
  } catch {
    return 'fr';
  }
}

function applyDocumentLanguage(language: string): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.lang = language;
  document.documentElement.dir = rtlLanguages.includes(language as Language) ? 'rtl' : 'ltr';
}

const initialLanguage = storedLanguage();
applyDocumentLanguage(initialLanguage);

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
    ar: { translation: ar }
  },
  lng: initialLanguage,
  fallbackLng: 'fr',
  supportedLngs: supportedLanguages,
  interpolation: { escapeValue: false },
  returnNull: false
});

export function isRtl(language: string): boolean {
  return rtlLanguages.includes(language as Language);
}

export function directionFor(language: string): 'rtl' | 'ltr' {
  return isRtl(language) ? 'rtl' : 'ltr';
}

const LOCALES: Record<Language, string> = { en: 'en-US', fr: 'fr-FR', ar: 'ar-DZ' };

export function localeFor(language: string): string {
  return LOCALES[language as Language] || 'en-US';
}

export function changeLanguage(language: string): void {
  if (!supportedLanguages.includes(language as Language)) {
    return;
  }
  i18n.changeLanguage(language);
  applyDocumentLanguage(language);
  try {
    window.localStorage.setItem('indemnity_lang', language);
  } catch {
    return;
  }
}

i18n.on('languageChanged', applyDocumentLanguage);

export default i18n;
