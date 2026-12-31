'use client';

import Image from 'next/image';
import Link from 'next/link';
import { SITE_NAME } from '../lib/i18n';
import { useT } from './language-provider';

export function HubBrand() {
  const t = useT();
  return (
    <Link className="brand" href="/dashboard" aria-label={`${t(SITE_NAME)} - ${t('الرئيسية')}`}>
      <span className="brand-mark">
        <Image src="/maeen-logo.svg" alt="" width={46} height={52} unoptimized priority />
      </span>
      <span className="brand-copy">
        <strong>{t(SITE_NAME)}</strong>
        <small>{t('مكتبة طلاب الطب')}</small>
      </span>
    </Link>
  );
}
