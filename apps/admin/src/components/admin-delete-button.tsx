'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { clientApi } from '../lib/client-api';
import { useT } from './language-provider';

export function AdminDeleteButton({ id, name }: { id: string; name: string }) {
  const t = useT();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    if (!confirm(t('سيتم حذف حساب المشرف {0} نهائيًا وإلغاء جلساته. هل أنت متأكد؟', [name])))
      return;
    setDeleting(true);
    try {
      await clientApi(`admins/${id}`, { method: 'DELETE' });
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? t(error.message) : t('تعذر حذف حساب المشرف.'));
      setDeleting(false);
    }
  }

  return (
    <button
      className="icon-button danger"
      type="button"
      title={t('حذف المشرف')}
      aria-label={t('حذف المشرف {0}', [name])}
      disabled={deleting}
      onClick={() => void remove()}
    >
      <Trash2 size={17} />
    </button>
  );
}
