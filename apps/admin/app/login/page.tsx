import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { LoginForm } from './login-form';
import { LanguageToggle } from '../../src/components/language-provider';
import { HubBrand } from '../../src/components/hub-brand';
import { getT } from '../../src/lib/i18n-server';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const t = await getT();
  const cookieStore = await cookies();
  if (cookieStore.has('med_admin_session')) {
    const base =
      process.env.API_INTERNAL_BASE_URL ??
      process.env.NEXT_PUBLIC_API_BASE_URL ??
      'http://localhost:3001/api';
    const response = await fetch(`${base}/v1/auth/me`, {
      headers: { cookie: cookieStore.toString() },
      cache: 'no-store',
    }).catch(() => null);
    if (response?.ok) redirect('/dashboard');
  }
  const { setup } = await searchParams;
  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-heading">
          <HubBrand />
          <LanguageToggle />
        </div>
        <h1 id="login-title">{t('تسجيل دخول الإدارة')}</h1>
        <p className="muted">{t('استخدم البريد الإلكتروني وكلمة المرور الخاصة بحسابك الإداري.')}</p>
        <LoginForm setupComplete={setup === 'success'} />
      </section>
    </main>
  );
}
