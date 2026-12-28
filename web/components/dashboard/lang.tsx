'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { formats, strings, translate, type Formats, type Lang, type Text } from '@/lib/i18n';

type Words = { lang: Lang; t: Text; f: Formats; tr: (text: string) => string };
const LangContext = createContext<Words | null>(null);
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo(() => ({ lang, t: strings[lang], f: formats(lang), tr: (text: string) => translate(lang, text) }), [lang]);
  return <LangContext value={value}>{children}</LangContext>;
}
export function useWords() {
  const words = useContext(LangContext);
  if (!words) throw new Error('LangProvider is missing');
  return words;
}
