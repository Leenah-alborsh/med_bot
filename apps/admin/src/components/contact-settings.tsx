'use client';
import { Phone, Plus, Save, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { clientApi } from '../lib/client-api';
import { useT } from './language-provider';

export type ContactInfo = {
  message: string;
  methods: Array<{ type: string; value: string; label?: string }>;
};

const TYPES: Record<string, { name: string; placeholder: string }> = {
  phone: { name: 'رقم هاتف', placeholder: '0599123456' },
  whatsapp: { name: 'واتساب', placeholder: '970599123456' },
  telegram: { name: 'تيليجرام', placeholder: '@username' },
  email: { name: 'بريد إلكتروني', placeholder: 'name@example.com' },
  link: { name: 'رابط', placeholder: 'https://' },
};
const MAX_METHODS = 8;

export function ContactSettings({ initial }: { initial: ContactInfo }) {
  const t = useT();
  const router = useRouter();
  const nextKey = useRef(initial.methods.length);
  const [text, setText] = useState(initial.message);
  const [rows, setRows] = useState(() =>
    initial.methods.map((method, key) => ({ key, ...method, label: method.label ?? '' })),
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const change = (key: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const saved = await clientApi<ContactInfo>('announcements/contact', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          methods: rows.map(({ type, value, label }) => ({ type, value, label })),
        }),
      });
      // Show the values as they were stored, for example without spaces in a number.
      setRows((current) =>
        current.map((row, index) => ({ ...row, value: saved.methods[index]?.value ?? row.value })),
      );
      setNotice(
        rows.length
          ? t('تم حفظ وسائل التواصل، وسيظهر الزر للطلاب في القائمة الرئيسية للبوت.')
          : t('تم الحفظ. لن يظهر زر التواصل في البوت لعدم وجود وسائل تواصل.'),
      );
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? t(error.message) : t('تعذر حفظ وسائل التواصل.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="editor-panel form" onSubmit={save}>
      <div className="section-title">
        <Phone size={18} />
        <h2>{t('تواصل معنا')}</h2>
      </div>
      <p className="muted">
        {t(
          'حدد كيف يتواصل الطلاب معكم. يظهر زر «تواصل معنا» في البوت عند إضافة وسيلة واحدة على الأقل.',
        )}
      </p>
      <label>
        {t('رسالة قبل وسائل التواصل (اختياري)')}
        <textarea
          rows={2}
          maxLength={500}
          value={text}
          placeholder={t('يمكنك التواصل معنا عبر:')}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      {rows.map((row, index) => (
        <fieldset className="contact-row" key={row.key}>
          <legend>{t('وسيلة {0}', [index + 1])}</legend>
          <label>
            {t('النوع')}
            <select
              value={row.type}
              onChange={(event) => change(row.key, { type: event.target.value })}
            >
              {Object.entries(TYPES).map(([type, { name }]) => (
                <option key={type} value={type}>
                  {t(name)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('الرقم أو الحساب أو الرابط')}
            <input
              dir="ltr"
              required
              maxLength={300}
              value={row.value}
              placeholder={TYPES[row.type]?.placeholder}
              onChange={(event) => change(row.key, { value: event.target.value })}
            />
          </label>
          <label>
            {t('الاسم الظاهر (اختياري)')}
            <input
              maxLength={40}
              value={row.label}
              onChange={(event) => change(row.key, { label: event.target.value })}
            />
          </label>
          <button
            className="icon-button"
            type="button"
            aria-label={t('حذف وسيلة {0}', [index + 1])}
            title={t('حذف وسيلة {0}', [index + 1])}
            onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}
          >
            <Trash2 size={18} />
          </button>
        </fieldset>
      ))}
      {rows.length < MAX_METHODS && (
        <button
          className="secondary"
          type="button"
          onClick={() =>
            setRows((current) => [
              ...current,
              { key: nextKey.current++, type: 'phone', value: '', label: '' },
            ])
          }
        >
          <Plus size={17} />
          {t('إضافة وسيلة تواصل')}
        </button>
      )}
      <button className="primary" disabled={busy}>
        <Save size={17} />
        {t('حفظ وسائل التواصل')}
      </button>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </form>
  );
}
