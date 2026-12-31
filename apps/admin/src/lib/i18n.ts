import { en } from './translations-en';

export const SITE_NAME = "Ma'een";
export const LANGUAGE_COOKIE = 'maeen_lang';
export type Lang = 'ar' | 'en';
type Params = ReadonlyArray<string | number>;

export const parseLang = (value: string | undefined): Lang => (value === 'en' ? 'en' : 'ar');
export const directionOf = (lang: Lang) => (lang === 'en' ? 'ltr' : 'rtl');

const fill = (text: string, params: Params) =>
  text.replace(/\{(\d+)\}/g, (match, index: string) => String(params[Number(index)] ?? match));

// Messages that already have their values filled in (from a helper or the API).
const patterns = Object.entries(en)
  .filter(([key]) => key.includes('{0}'))
  .map(([key, text]) => ({
    text,
    pattern: new RegExp(
      `^${key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d+\}/g, '([\\s\\S]+?)')}$`,
    ),
  }));

/** Interface text is written in Arabic, which is also its translation key. */
export function translate(lang: Lang, text: string, params: Params = []) {
  if (lang === 'ar') return fill(text, params);
  const exact = en[text];
  if (exact !== undefined) return fill(exact, params);
  if (/[\u{600}-\u{6ff}]/u.test(text)) {
    for (const entry of patterns) {
      const match = entry.pattern.exec(text);
      if (match) return fill(entry.text, match.slice(1));
    }
  }
  return fill(text, params);
}

export function createTranslator(lang: Lang) {
  return Object.assign((text: string, params?: Params) => translate(lang, text, params), {
    lang,
    locale: lang === 'en' ? 'en-GB' : 'ar',
  });
}
