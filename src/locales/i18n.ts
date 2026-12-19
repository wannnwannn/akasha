import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import translationFR from './fr/translation.json';
import translationEN from './en/translation.json';

const savedLang =
  typeof window !== 'undefined' ? window.localStorage.getItem('akasha_lang') : null;

const initialLang: 'fr' | 'en' =
  savedLang === 'en' || savedLang === 'fr'
    ? savedLang
    : typeof navigator !== 'undefined' &&
      navigator.language.toLowerCase().startsWith('en')
    ? 'en'
    : 'fr';

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: translationFR },
    en: { translation: translationEN },
  },
  lng: initialLang,
  fallbackLng: 'fr',
  supportedLngs: ['fr', 'en'],
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
});

export default i18n;