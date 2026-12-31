'use client';

import Link from 'next/link';
import { usageQuery, type UsageFilters } from '../lib/bot-users';
import styles from './bot-usage.module.css';
import { useT } from './language-provider';

export function BotUsageFilters({
  filters,
  search = false,
}: {
  filters: UsageFilters;
  search?: boolean;
}) {
  const t = useT();
  return (
    <form className={`${styles.filters} ${search ? styles.withSearch : ''}`} method="get">
      {search && (
        <label className={styles.searchField}>
          {t('بحث بالاسم أو المعرّف')}
          <input
            name="search"
            defaultValue={filters.search}
            maxLength={100}
            placeholder={t('الاسم، اسم المستخدم أو المعرّف')}
          />
        </label>
      )}
      <label>
        {t('من تاريخ (UTC)')}
        <input type="date" name="from" dir="ltr" defaultValue={filters.from} />
      </label>
      <label>
        {t('إلى تاريخ (UTC)')}
        <input type="date" name="to" dir="ltr" defaultValue={filters.to} />
      </label>
      <div className={styles.filterActions}>
        <button type="submit">{t('تطبيق')}</button>
        <Link href="?">{t('مسح الفلاتر')}</Link>
      </div>
    </form>
  );
}

export function UsagePagination({
  total,
  page,
  pageSize,
  filters,
}: {
  total: number;
  page: number;
  pageSize: number;
  filters: UsageFilters;
}) {
  const t = useT();
  return (
    <nav className={styles.pagination} aria-label={t('صفحات النتائج')}>
      <span>
        {total} {t('نتيجة · الصفحة')} {page} {t('من')} {Math.max(1, Math.ceil(total / pageSize))}
      </span>
      {page > 1 && (
        <Link className={styles.activityLink} href={`?${usageQuery(filters, String(page - 1))}`}>
          {t('السابق')}
        </Link>
      )}
      {page * pageSize < total && (
        <Link className={styles.activityLink} href={`?${usageQuery(filters, String(page + 1))}`}>
          {t('التالي')}
        </Link>
      )}
    </nav>
  );
}
