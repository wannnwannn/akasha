import { createContext, useContext } from 'react';
import type { TFunction } from 'i18next';

export type Lang = 'fr' | 'en';

export interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFunction;
}

export const LangContext = createContext<LangContextValue>({
  lang: 'fr',
  setLang: () => {},
  t: ((key: string) => key) as unknown as TFunction,
});

export const useLang = () => useContext(LangContext);