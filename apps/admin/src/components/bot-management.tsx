'use client';
import { Camera, ImagePlus, Megaphone, Save, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { clientApi } from '../lib/client-api';
import { useT } from './language-provider';

type Data = {
  welcomeMessage: string;
  hasWelcomePhoto: boolean;
  years: Array<{ id: string; nameAr: string }>;
  recent: Array<{
    id: string;
    message: string;
    targetYearIds: string[];
    status: string;
    recipientCount: number;
    sentCount: number;
    failedCount: number;
    createdAt: string;
  }>;
};
const statusLabel: Record<string, string> = {
  QUEUED: 'بانتظار الإرسال',
  PROCESSING: 'جارٍ الإرسال',
  COMPLETED: 'مكتمل',
  FAILED: 'فشل',
};
export function BotManagement({
  initial,
  canManageBot,
  canSendAnnouncements,
}: {
  initial: Data;
  canManageBot: boolean;
  canSendAnnouncements: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function updateProfilePhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = event.currentTarget;
    try {
      await clientApi('announcements/profile-photo', {
        method: 'POST',
        body: new FormData(form),
      });
      setMessage(t('تم تغيير صورة البوت على Telegram بنجاح.'));
      form.reset();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر تغيير صورة البوت.'));
    } finally {
      setBusy(false);
    }
  }
  async function saveWelcome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = event.currentTarget;
    try {
      await clientApi('announcements/welcome', { method: 'POST', body: new FormData(form) });
      setMessage(t('تم حفظ رسالة وصورة البدء. أرسل /start للبوت لمعاينتها.'));
      form.reset();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر حفظ إعدادات البدء.'));
    } finally {
      setBusy(false);
    }
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const yearIds = data.getAll('yearIds').map(String);
    const target = yearIds.length
      ? t('طلاب {0} سنة محددة', [yearIds.length])
      : t('جميع مستخدمي البوت');
    if (!confirm(t('سيتم إرسال الإعلان إلى {0}. هل تريد المتابعة؟', [target]))) return;
    setBusy(true);
    try {
      await clientApi('announcements', {
        method: 'POST',
        body: JSON.stringify({
          message: data.get('message'),
          yearIds,
          useWelcomePhoto: data.get('useWelcomePhoto') === 'on',
        }),
      });
      setMessage(t('تمت إضافة الإعلان إلى طابور الإرسال.'));
      form.reset();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر جدولة الإعلان.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{t('إدارة التواصل')}</p>
          <h1>{t('البوت والإعلانات')}</h1>
          <p className="muted">
            {t('تحكم بصورة البوت ورسالة البدء، وأرسل إعلانات عامة أو مخصصة حسب السنة.')}
          </p>
        </div>
      </header>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <section className="workspace-grid">
        {canManageBot && (
          <form className="editor-panel form" onSubmit={updateProfilePhoto}>
            <div className="section-title">
              <Camera size={18} />
              <h2>{t('صورة البوت')}</h2>
            </div>
            <label>
              {t('الصورة الجديدة')}
              <input name="photo" type="file" accept=".jpg,.jpeg,image/jpeg" required />
            </label>
            <p className="muted">{t('اختر صورة JPG بحجم لا يتجاوز 10 ميجابايت.')}</p>
            <button className="primary" type="submit" disabled={busy}>
              <Camera size={17} />
              {t('تغيير صورة البوت')}
            </button>
          </form>
        )}
        {canSendAnnouncements && (
          <form className="editor-panel form" onSubmit={saveWelcome}>
            <div className="section-title">
              <ImagePlus size={18} />
              <h2>{t('رسالة البدء')}</h2>
            </div>
            <label>
              {t('نص الترحيب')}
              <textarea
                name="message"
                rows={6}
                defaultValue={initial.welcomeMessage}
                maxLength={1024}
                required
              />
            </label>
            <label>
              {t('صورة الترحيب (اختياري)')}
              <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
            </label>
            {initial.hasWelcomePhoto && (
              <label className="checkbox-line">
                <input name="removePhoto" type="checkbox" value="true" />{' '}
                {t('إزالة الصورة الحالية')}
              </label>
            )}
            <button className="primary" disabled={busy}>
              <Save size={17} />
              {t('حفظ إعدادات البدء')}
            </button>
          </form>
        )}
        {canSendAnnouncements && (
          <form className="editor-panel form" onSubmit={send}>
            <div className="section-title">
              <Megaphone size={18} />
              <h2>{t('إعلان جديد')}</h2>
            </div>
            <label>
              {t('نص الإعلان')}
              <textarea name="message" rows={7} maxLength={1024} required />
            </label>
            <fieldset>
              <legend>{t('الطلاب المستهدفون')}</legend>
              <p className="muted">{t('عدم تحديد سنة يعني الإرسال لجميع مستخدمي البوت.')}</p>
              <div className="permission-grid">
                {initial.years.map((year) => (
                  <label className="checkbox-line" key={year.id}>
                    <input name="yearIds" type="checkbox" value={year.id} />
                    {year.nameAr}
                  </label>
                ))}
              </div>
            </fieldset>
            {initial.hasWelcomePhoto && (
              <label className="checkbox-line">
                <input name="useWelcomePhoto" type="checkbox" /> {t('إرفاق صورة الترحيب')}
              </label>
            )}
            <button className="primary" disabled={busy}>
              <Send size={17} />
              {t('إرسال الإعلان')}
            </button>
          </form>
        )}
      </section>
      <section className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('الإعلان')}</th>
              <th>{t('الاستهداف')}</th>
              <th>{t('الحالة')}</th>
              <th>{t('النتيجة')}</th>
            </tr>
          </thead>
          <tbody>
            {initial.recent.map((item) => (
              <tr key={item.id}>
                <td>{item.message.slice(0, 100)}</td>
                <td>
                  {item.targetYearIds.length
                    ? t('{0} سنة', [item.targetYearIds.length])
                    : t('الجميع')}
                </td>
                <td>
                  <span className="badge">{t(statusLabel[item.status] ?? item.status)}</span>
                </td>
                <td>
                  {item.sentCount} {t('ناجح /')} {item.failedCount} {t('فشل')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
