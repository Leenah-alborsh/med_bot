'use client';

import { useRouter } from 'next/navigation';
import { clientApi } from '../lib/client-api';
import { LogOut } from 'lucide-react';
import { useT } from './language-provider';

export function LogoutButton() {
  const t = useT();
  const router = useRouter();
  return (
    <button
      className="text-button"
      type="button"
      title={t('تسجيل الخروج')}
      aria-label={t('تسجيل الخروج')}
      onClick={async () => {
        await clientApi('auth/logout', { method: 'POST' });
        router.replace('/login');
        router.refresh();
      }}
    >
      <LogOut size={18} />
      <span className="sr-only">{t('تسجيل الخروج')}</span>
    </button>
  );
}
