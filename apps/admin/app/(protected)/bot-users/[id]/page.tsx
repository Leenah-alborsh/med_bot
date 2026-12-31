import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getCurrentAdmin, serverApi, ServerApiError } from '../../../../src/lib/server-api';
import {
  activityDate,
  usageLabels,
  usageQuery,
  userName,
  type UserIdentity,
  type UsageFilters,
} from '../../../../src/lib/bot-users';
import { BotUsageFilters, UsagePagination } from '../../../../src/components/bot-usage-filters';
import styles from '../../../../src/components/bot-usage.module.css';
import { getT } from '../../../../src/lib/i18n-server';

type Result = {
  student: UserIdentity;
  total: number;
  page: number;
  pageSize: number;
  actions: Array<{ action: string; count: number }>;
  recentInteractions: Array<{
    id: string;
    action: string;
    isSessionStart: boolean;
    createdAt: string;
  }>;
  content: Array<{
    id: string;
    eventType: string;
    createdAt: string;
    contentItem: {
      titleAr: string;
      contentType: string;
      section: { nameAr: string; course: { nameAr: string } };
    };
  }>;
};

export default async function BotUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<UsageFilters>;
}) {
  const t = await getT();
  const admin = await getCurrentAdmin();
  if (!admin.roleKeys.includes('super-admin')) redirect('/dashboard');
  const { id } = await params;
  const filters = await searchParams;
  let result: Result;
  try {
    result = await serverApi<Result>(
      `statistics/bot-users/${encodeURIComponent(id)}?${usageQuery(filters)}`,
    );
  } catch (error) {
    if (error instanceof ServerApiError && error.status === 404) notFound();
    if (error instanceof ServerApiError && error.status === 400)
      return (
        <main className="page">
          <h1>{t('تعذّر عرض النشاط')}</h1>
          <p role="alert">{t('تحقق من المعرّف والتواريخ ورقم الصفحة.')}</p>
          <Link href="/bot-users">{t('العودة للمستخدمين')}</Link>
        </main>
      );
    throw error;
  }
  return (
    <main className="page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{t('نشاط المستخدم')}</p>
          <h1>{userName(result.student)}</h1>
          <p dir="ltr">
            {result.student.username ? `@${result.student.username} · ` : ''}
            {result.student.telegramUserId}
          </p>
          <p className="muted">
            {t('أول استخدام:')} {activityDate(t.lang, result.student.firstSeenAt)}{' '}
            {t('· آخر نشاط:')} {activityDate(t.lang, result.student.lastSeenAt)}
          </p>
        </div>
        <Link className={styles.activityLink} href="/bot-users">
          {t('جميع المستخدمين')}
        </Link>
      </header>
      <BotUsageFilters filters={filters} />
      <section>
        <h2>{t('التفاعلات ضمن الفترة')}</h2>
        <div className={styles.metrics}>
          {result.actions.map((row) => (
            <article className={styles.metric} key={row.action}>
              <p>{t(usageLabels[row.action] ?? row.action)}</p>
              <strong>{row.count}</strong>
            </article>
          ))}
        </div>
        {!result.actions.length && (
          <p className="empty-state">{t('لا توجد تفاعلات مسجّلة ضمن الفترة.')}</p>
        )}
      </section>
      <section>
        <h2>{t('المحتوى الذي استخدمه')}</h2>
        <div className={`table-wrap ${styles.detailTable}`}>
          <table>
            <thead>
              <tr>
                <th>{t('المحتوى')}</th>
                <th>{t('المادة / القسم')}</th>
                <th>{t('الإجراء')}</th>
                <th>{t('الوقت بتوقيت فلسطين')}</th>
              </tr>
            </thead>
            <tbody>
              {result.content.map((row) => (
                <tr key={row.id}>
                  <td data-label={t('المحتوى')}>{row.contentItem.titleAr}</td>
                  <td data-label={t('المادة / القسم')}>
                    {row.contentItem.section.course.nameAr}
                    <span className="table-subtitle">{row.contentItem.section.nameAr}</span>
                  </td>
                  <td data-label={t('الإجراء')}>
                    {t(usageLabels[row.eventType] ?? row.eventType)}
                  </td>
                  <td data-label={t('الوقت بتوقيت فلسطين')}>
                    <time dateTime={row.createdAt}>{activityDate(t.lang, row.createdAt)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!result.content.length && (
            <p className="empty-state">{t('لا توجد طلبات محتوى ضمن الفترة.')}</p>
          )}
        </div>
        <UsagePagination {...result} filters={filters} />
      </section>
      <section>
        <h2>{t('آخر 25 تفاعلًا ضمن الفترة')}</h2>
        <div className={`table-wrap ${styles.detailTable}`}>
          <table>
            <thead>
              <tr>
                <th>{t('التفاعل')}</th>
                <th>{t('الجلسة')}</th>
                <th>{t('الوقت بتوقيت فلسطين')}</th>
              </tr>
            </thead>
            <tbody>
              {result.recentInteractions.map((row) => (
                <tr key={row.id}>
                  <td data-label={t('التفاعل')}>{t(usageLabels[row.action] ?? row.action)}</td>
                  <td data-label={t('الجلسة')}>
                    {row.isSessionStart ? t('بداية جلسة') : t('استمرار')}
                  </td>
                  <td data-label={t('الوقت بتوقيت فلسطين')}>
                    <time dateTime={row.createdAt}>{activityDate(t.lang, row.createdAt)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!result.recentInteractions.length && (
            <p className="empty-state">{t('لا توجد تفاعلات.')}</p>
          )}
        </div>
      </section>
    </main>
  );
}
