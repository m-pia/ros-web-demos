'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Language = {
  english: boolean;
  toggle: () => void;
};

const LanguageContext = createContext<Language>({ english: false, toggle: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [english, setEnglish] = useState(false);

  useEffect(() => {
    document.documentElement.lang = english ? 'en' : 'ko';
  }, [english]);

  return (
    <LanguageContext.Provider value={{ english, toggle: () => setEnglish((value) => !value) }}>
      {children}
    </LanguageContext.Provider>
  );
}

/** 지금 언어와, 두 언어 가운데 하나를 고르는 t(한국어, 영어) */
export function useLanguage() {
  const { english, toggle } = useContext(LanguageContext);
  return { english, toggle, t: (ko: string, en: string) => (english ? en : ko) };
}
