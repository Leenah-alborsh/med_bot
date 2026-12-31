'use client';

import Link from 'next/link';
import { BookHeart } from 'lucide-react';
import { SITE_NAME } from '../lib/i18n';
import { useT } from './language-provider';

export function HubBrand() {
  const t = useT();
  return (
    <Link className="brand" href="/dashboard" aria-label={`${t(SITE_NAME)} - ${t('الرئيسية')}`}>
      <span className="brand-mark">
        <BookHeart size={27} strokeWidth={1.8} />
      </span>
      <span className="brand-copy">
        <strong>{t(SITE_NAME)}</strong>
        <small>{t('بوابة المحتوى التعليمي')}</small>
      </span>
    </Link>
  );
}
