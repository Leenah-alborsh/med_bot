import { HubBrand } from '../../src/components/hub-brand';
import { LanguageToggle } from '../../src/components/language-provider';
import { SetupPasswordForm } from './setup-password-form';
import { getT } from '../../src/lib/i18n-server';

export default async function SetupPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const t = await getT();
  const { token } = await searchParams;
  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="login-heading">
          <HubBrand />
          <LanguageToggle />
        </div>
        <p className="eyebrow">{t('دعوة مشرف جديد')}</p>
        <h1>{t('إعداد كلمة المرور')}</h1>
        <p className="muted">
          {t(
            'اختر كلمة مرور خاصة بك. رابط الدعوة صالح لمرة واحدة فقط، وبعدها يمكنك الدخول من صفحة الإدارة المعتادة.',
          )}
        </p>
        <SetupPasswordForm token={token} />
      </section>
    </main>
  );
}
