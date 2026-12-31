'use client';

import { Languages } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useMemo, useTransition, type ReactNode } from 'react';
import { createTranslator, LANGUAGE_COOKIE, type Lang } from '../lib/i18n';

const LanguageContext = createContext(createTranslator('ar'));

export function LanguageProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const translator = useMemo(() => createTranslator(lang), [lang]);
  return <LanguageContext.Provider value={translator}>{children}</LanguageContext.Provider>;
}

export const useT = () => useContext(LanguageContext);

export function LanguageToggle() {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next: Lang = t.lang === 'en' ? 'ar' : 'en';
  const label = next === 'en' ? 'English' : 'العربية';
  return (
    <button
      className="language-toggle"
      type="button"
      lang={next}
      title={label}
      disabled={pending}
      onClick={() => {
        document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        startTransition(() => router.refresh());
      }}
    >
      <Languages size={17} />
      <span>{label}</span>
    </button>
  );
}
