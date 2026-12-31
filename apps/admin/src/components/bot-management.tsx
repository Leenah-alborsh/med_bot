'use client';
import { Camera, ImageIcon, ImagePlus, Megaphone, Save, Send, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ANNOUNCEMENT_PHOTO_TYPES, preparePhoto } from '../lib/announcement-photo';
import { clientApi } from '../lib/client-api';
import { ContactSettings, type ContactInfo } from './contact-settings';
import { useT } from './language-provider';

type Data = {
  welcomeMessage: string;
  hasWelcomePhoto: boolean;
  contact?: ContactInfo;
  years: Array<{ id: string; nameAr: string }>;
  recent: Array<{
    id: string;
    message: string;
    hasPhoto?: boolean;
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
  canEditContact,
}: {
  initial: Data;
  canManageBot: boolean;
  canSendAnnouncements: boolean;
  canEditContact: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!photoPreview) return;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);
  function clearPhoto() {
    if (photoInput.current) photoInput.current.value = '';
    setPhotoPreview(null);
  }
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
    const photo = photoInput.current?.files?.[0];
    const question = photo
      ? t('سيتم إرسال الإعلان مع الصورة إلى {0}. هل تريد المتابعة؟', [target])
      : t('سيتم إرسال الإعلان إلى {0}. هل تريد المتابعة؟', [target]);
    if (!confirm(question)) return;
    setBusy(true);
    try {
      let body: BodyInit;
      if (photo) {
        data.set('photo', await preparePhoto(photo));
        data.delete('useWelcomePhoto');
        body = data;
      } else {
        body = JSON.stringify({
          message: data.get('message'),
          yearIds,
          useWelcomePhoto: data.get('useWelcomePhoto') === 'on',
        });
      }
      await clientApi('announcements', { method: 'POST', body });
      clearPhoto();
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
            <label>
              {t('صورة الإعلان (اختياري)')}
              <input
                ref={photoInput}
                name="photo"
                type="file"
                accept={ANNOUNCEMENT_PHOTO_TYPES.join(',')}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  setPhotoPreview(file ? URL.createObjectURL(file) : null);
                }}
              />
            </label>
            {photoPreview && (
              <div className="photo-preview">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview, nothing to optimize */}
                <img src={photoPreview} alt={t('معاينة صورة الإعلان')} />
                <button
                  className="icon-button"
                  type="button"
                  aria-label={t('إزالة الصورة')}
                  title={t('إزالة الصورة')}
                  onClick={clearPhoto}
                >
                  <X size={18} />
                </button>
              </div>
            )}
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
            {initial.hasWelcomePhoto && !photoPreview && (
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
        {canEditContact && (
          <ContactSettings initial={initial.contact ?? { message: '', methods: [] }} />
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
                <td>
                  {item.hasPhoto && (
                    <ImageIcon
                      className="announcement-photo-mark"
                      size={16}
                      aria-label={t('مع صورة')}
                    />
                  )}
                  {item.message.slice(0, 100)}
                </td>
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
