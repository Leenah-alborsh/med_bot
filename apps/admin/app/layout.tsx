import type { Metadata } from 'next';
import { LanguageProvider } from '../src/components/language-provider';
import { directionOf, SITE_NAME } from '../src/lib/i18n';
import { getT } from '../src/lib/i18n-server';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: `${t(SITE_NAME)} - ${t('لوحة الإدارة')}`,
    description: t('لوحة إدارة مكتبة مَعين لطلاب الطب'),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { lang } = await getT();
  return (
    <html lang={lang} dir={directionOf(lang)}>
      <body>
        <LanguageProvider lang={lang}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
