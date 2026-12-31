import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Activity, CalendarDays, FileText, LogIn, Users, UserCheck } from 'lucide-react';
import styles from '../../../src/components/bot-usage.module.css';
import { getCurrentAdmin, serverApi, ServerApiError } from '../../../src/lib/server-api';
import {
  activityDate,
  usageLabels,
  usageQuery,
  userName,
  type UserIdentity,
  type UsageFilters,
} from '../../../src/lib/bot-users';
import { BotUsageFilters, UsagePagination } from '../../../src/components/bot-usage-filters';
import { getT } from '../../../src/lib/i18n-server';

type Result = {
  total: number;
  page: number;
  pageSize: number;
  summary: {
    sessions: number;
    interactions: number;
    contentUses: number;
    activeToday: number;
    activeWeek: number;
  };
  items: Array<
    UserIdentity & {
      selectedAcademicYear: { nameAr: string } | null;
      sessions: number;
      starts: number;
      interactions: number;
      contentUses: Array<{ type: string; count: number }>;
    }
  >;
};

export default async function BotUsersPage({
  searchParams,
}: {
  searchParams: Promise<UsageFilters>;
}) {
  const t = await getT();
  const admin = await getCurrentAdmin();
  if (!admin.roleKeys.includes('super-admin')) redirect('/dashboard');
  const filters = await searchParams;
  let result: Result;
  try {
    result = await serverApi<Result>(`statistics/bot-users?${usageQuery(filters)}`);
  } catch (error) {
    if (error instanceof ServerApiError && error.status === 400)
      return (
        <main className="page">
          <h1>{t('مستخدمو البوت')}</h1>
          <p role="alert">
            {t('تحقق من التواريخ ورقم الصفحة. تاريخ البداية يجب أن يسبق النهاية.')}
          </p>
          <Link href="/bot-users">{t('إعادة ضبط الفلاتر')}</Link>
        </main>
      );
    throw error;
  }
  return (
    <main className="page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{t('للسوبر أدمن')}</p>
          <h1>{t('مستخدمو البوت')}</h1>
          <p className={`muted ${styles.intro}`}>
            {t(
              'الجلسة تبدأ بأول تفاعل، ثم بعد انقطاع 30 دقيقة. فتح المحادثة وحده لا يُحسب. عدّ الجلسات والتفاعلات يبدأ من تفعيل التتبّع؛ سجلات المحتوى السابقة متاحة.',
            )}
          </p>
        </div>
      </header>
      <BotUsageFilters filters={filters} search />
      <section className={styles.metrics} aria-label={t('ملخص الاستخدام')}>
        {[
          {
            label: t('المستخدمون'),
            value: result.total,
            icon: Users,
            note: t('حسب الفلاتر المحددة'),
          },
          {
            label: t('الجلسات'),
            value: result.summary.sessions,
            icon: LogIn,
            note: t('حسب الفلاتر المحددة'),
          },
          {
            label: t('التفاعلات'),
            value: result.summary.interactions,
            icon: Activity,
            note: t('حسب الفلاتر المحددة'),
          },
          {
            label: t('طلبات المحتوى'),
            value: result.summary.contentUses,
            icon: FileText,
            note: t('حسب الفلاتر المحددة'),
          },
          {
            label: t('نشطون خلال 24 ساعة'),
            value: result.summary.activeToday,
            icon: UserCheck,
            note: t('جميع المستخدمين'),
          },
          {
            label: t('نشطون خلال 7 أيام'),
            value: result.summary.activeWeek,
            icon: CalendarDays,
            note: t('جميع المستخدمين'),
          },
        ].map(({ label, value, icon: Icon, note }) => (
          <article className={styles.metric} key={label}>
            <p>{label}</p>
            <span className={styles.metricIcon} aria-hidden="true">
              <Icon size={20} />
            </span>
            <strong>{value.toLocaleString('en-US')}</strong>
            <small>{note}</small>
          </article>
        ))}
      </section>
      <div className={styles.tableHeading}>
        <h2>{t('قائمة المستخدمين')}</h2>
        <p>
          {t('مرتبة حسب آخر نشاط ·')} {result.total.toLocaleString('en-US')} {t('مستخدم')}
        </p>
      </div>
      <div className={`table-wrap ${styles.usersTable}`}>
        <table>
          <thead>
            <tr>
              <th>{t('المستخدم')}</th>
              <th>{t('السنة')}</th>
              <th>{t('أوقات النشاط')}</th>
              <th>{t('نشاط البوت')}</th>
              <th>{t('المحتوى المستخدم')}</th>
              <th>{t('التفاصيل')}</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((user) => (
              <tr key={user.id}>
                <td className={styles.userCell}>
                  <strong>{userName(user)}</strong>
                  <div className={styles.identity}>
                    {user.username && <bdi>@{user.username}</bdi>}
                    <bdi>{user.telegramUserId}</bdi>
                  </div>
                </td>
                <td data-label={t('السنة الدراسية')}>
                  {user.selectedAcademicYear?.nameAr ?? t('غير محددة')}
                </td>
                <td>
                  <div className={styles.dates}>
                    <div className={styles.dateLine}>
                      <small>{t('آخر نشاط')}</small>
                      <time dateTime={user.lastSeenAt}>
                        {activityDate(t.lang, user.lastSeenAt)}
                      </time>
                    </div>
                    <div className={styles.dateLine}>
                      <small>{t('أول استخدام')}</small>
                      <time dateTime={user.firstSeenAt}>
                        {activityDate(t.lang, user.firstSeenAt)}
                      </time>
                    </div>
                  </div>
                </td>
                <td>
                  <div className={styles.counts}>
                    <div>
                      <strong>{user.sessions}</strong>
                      <small>{t('جلسات')}</small>
                    </div>
                    <div>
                      <strong>{user.starts}</strong>
                      <small>
                        <bdi dir="ltr">/start</bdi>
                      </small>
                    </div>
                    <div>
                      <strong>{user.interactions}</strong>
                      <small>{t('تفاعلات')}</small>
                    </div>
                  </div>
                </td>
                <td data-label={t('المحتوى المستخدم')}>
                  <div className={styles.contentUses}>
                    {user.contentUses.map((row) => (
                      <span className={styles.contentBadge} key={row.type}>
                        {t(usageLabels[row.type] ?? row.type)} <strong>{row.count}</strong>
                      </span>
                    ))}
                    {!user.contentUses.length && '—'}
                  </div>
                </td>
                <td>
                  <Link
                    className={styles.activityLink}
                    href={`/bot-users/${user.id}?${usageQuery({ from: filters.from, to: filters.to })}`}
                  >
                    {t('عرض النشاط')}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!result.items.length && (
          <div className="empty-state">{t('لا يوجد مستخدمون مطابقون للفلاتر.')}</div>
        )}
      </div>
      <UsagePagination {...result} filters={filters} />
      <p className={styles.footnote}>
        {t(
          'الأوقات بتوقيت فلسطين. طلب الرابط يعني إرسال الرابط للمستخدم؛ لا يؤكد فتحه في المتصفح. طلب الملف لا يؤكد تنزيله على الجهاز.',
        )}
      </p>
    </main>
  );
}
