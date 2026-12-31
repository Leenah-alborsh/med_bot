import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentAdmin, serverApi, ServerApiError } from '../../../src/lib/server-api';
import { contributionLabels } from '../../../src/lib/contribution-labels';
import { getT } from '../../../src/lib/i18n-server';

type Report = {
  month: string;
  totalUploads: number;
  unattributedUploads: number;
  items: Array<{
    id: string;
    displayNameAr: string;
    email: string;
    uploads: number;
    percentage: number;
    totalActions: number;
    lastActivity: string | null;
    actions: Array<{ actionKey: string; count: number }>;
  }>;
  details: null | {
    page: number;
    pageSize: number;
    totalFiles: number;
    files: Array<{
      id: string;
      originalFilename: string;
      contentItemId: string;
      createdAt: string;
      contentItem: { titleAr: string; state: string };
    }>;
    events: Array<{
      id: string;
      actionKey: string;
      entityType: string;
      entityId: string | null;
      createdAt: string;
    }>;
  };
};
const stateLabels: Record<string, string> = {
  DRAFT: 'مسودة',
  PUBLISHED: 'منشور',
  ARCHIVED: 'مؤرشف',
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; adminId?: string; page?: string }>;
}) {
  const t = await getT();
  const date = (value: string) =>
    new Date(value).toLocaleString(t.locale, { timeZone: 'Asia/Hebron' });
  const admin = await getCurrentAdmin();
  if (!admin.roleKeys.includes('super-admin')) redirect('/dashboard');
  const search = await searchParams;
  const query = new URLSearchParams();
  if (search.month) query.set('month', search.month);
  if (search.adminId) query.set('adminId', search.adminId);
  if (search.page) query.set('page', search.page);
  let data: Report;
  try {
    data = await serverApi<Report>(`audit/contributions?${query}`);
  } catch (error) {
    // Keep authentication redirects intact and report failed API requests without
    // crashing the entire dashboard or pretending the team has zero activity.
    if (!(error instanceof ServerApiError) && !(error instanceof TypeError)) throw error;
    const status = error instanceof ServerApiError ? error.status : null;
    const message =
      status === 403
        ? t('لا يملك هذا الحساب صلاحية الاطلاع على تقرير المساهمات.')
        : status === 400
          ? t('تعذّر عرض التقرير وفق الخيارات المحددة. يُرجى فتح التقرير بالشهر الحالي.')
          : t(
              'تقرير مساهمات المشرفين غير متاح حاليًا. يُرجى المحاولة مرة أخرى لاحقًا، وفي حال استمرار المشكلة يُرجى التواصل مع الدعم الفني.',
            );
    return (
      <main className="page">
        <header className="page-heading">
          <h1>{t('مساهمات المشرفين')}</h1>
        </header>
        <section role="alert">
          <h2>{t('تعذّر عرض التقرير')}</h2>
          <p>{message}</p>
          {status !== null && (
            <p>
              {t('رمز الخطأ:')} {status}
            </p>
          )}
          <p>{t('لا يعني ذلك عدم وجود مساهمات مسجّلة.')}</p>
          <Link href="/contributions">{t('إعادة المحاولة')}</Link>
          {' · '}
          <Link href="/dashboard">{t('العودة إلى الرئيسية')}</Link>
        </section>
      </main>
    );
  }
  const selected = data.items.find((item) => item.id === search.adminId);
  const detailUrl = (id: string, page = 1) =>
    `/contributions?${new URLSearchParams({ month: data.month, adminId: id, page: String(page) })}`;
  return (
    <main className="page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{t('متابعة الفريق')}</p>
          <h1>{t('مساهمات المشرفين')}</h1>
        </div>
      </header>
      <form method="get" className="inline-upload">
        <label>
          {t('الشهر')} <input type="month" name="month" defaultValue={data.month} required />
        </label>
        <button type="submit">{t('عرض الشهر')}</button>
      </form>
      <p>
        {t(
          'نسبة المساهمة = عدد ملفات تليجرام المنسوبة للمشرف ÷ مجموع ملفات الفريق خلال الشهر. يُحسب الشهر بتوقيت فلسطين. تشمل الملفات المصنّفة من الوارد والمنشورة والمسودات، ولا تُحسب الروابط الخارجية.',
        )}
      </p>
      <p>
        {t('إجمالي الملفات المنسوبة للفريق:')} <strong>{data.totalUploads}</strong>
        {t(
          '. هذه النسبة تقيس عدد الملفات، ولا تقيس جودة العمل أو ساعات الدوام. يُعرض النشاط المسجّل منفصلًا، دون احتساب تسجيل الدخول.',
        )}
      </p>
      {data.unattributedUploads > 0 && (
        <p role="status">
          {t('هناك')} {data.unattributedUploads}{' '}
          {t(
            'ملفًا دون اسم رافع محفوظ؛ لا تدخل في نسب الفريق. الملفات المحذوفة نهائيًا لا تدخل في عدد الملفات الحالي، وتبقى العمليات المسجّلة في سجل النشاط.',
          )}
        </p>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('المشرف')}</th>
              <th>{t('الملفات')}</th>
              <th>{t('نسبة المساهمة')}</th>
              <th>{t('العمليات')}</th>
              <th>{t('آخر نشاط في الشهر')}</th>
              <th>{t('التفاصيل')}</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr key={item.id}>
                <td>
                  {item.displayNameAr}
                  <span className="table-subtitle">{item.email}</span>
                </td>
                <td>{item.uploads}</td>
                <td>
                  <progress
                    value={item.percentage}
                    max={100}
                    aria-label={t('نسبة مساهمة {0}', [item.displayNameAr])}
                  />{' '}
                  {item.percentage}%
                </td>
                <td>{item.totalActions}</td>
                <td>{item.lastActivity ? date(item.lastActivity) : t('لا يوجد نشاط مسجّل')}</td>
                <td>
                  <Link href={detailUrl(item.id)}>{t('عرض الملفات والنشاط')}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.items.length && <p>{t('لا يوجد مشرفون.')}</p>}
      {selected && data.details && (
        <section aria-label={t('تفاصيل مساهمة المشرف')}>
          <h2>
            {selected.displayNameAr} {t('— تفاصيل الشهر')}
          </h2>
          <ul>
            {selected.actions.map((action) => (
              <li key={action.actionKey}>
                {t(contributionLabels[action.actionKey] ?? action.actionKey)}: {action.count}
              </li>
            ))}
          </ul>
          <h3>
            {t('الملفات المرفوعة (')}
            {data.details.totalFiles})
          </h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('الملف')}</th>
                  <th>{t('المحتوى')}</th>
                  <th>{t('الحالة')}</th>
                  <th>{t('التاريخ')}</th>
                  <th>{t('فتح')}</th>
                </tr>
              </thead>
              <tbody>
                {data.details.files.map((file) => (
                  <tr key={file.id}>
                    <td>{file.originalFilename}</td>
                    <td>{file.contentItem.titleAr}</td>
                    <td>{t(stateLabels[file.contentItem.state] ?? file.contentItem.state)}</td>
                    <td>{date(file.createdAt)}</td>
                    <td>
                      <a
                        href={`/api/backend/content/${file.contentItemId}/attachments/${file.id}/open`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t('فتح الملف')}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.details.totalFiles && <p>{t('لا توجد ملفات منسوبة لهذا المشرف في هذا الشهر.')}</p>}
          <nav aria-label={t('صفحات ملفات المشرف')}>
            {data.details.page > 1 && (
              <Link href={detailUrl(selected.id, data.details.page - 1)}>{t('السابق')}</Link>
            )}{' '}
            {t('صفحة')} {data.details.page}{' '}
            {data.details.page * data.details.pageSize < data.details.totalFiles && (
              <Link href={detailUrl(selected.id, data.details.page + 1)}>{t('التالي')}</Link>
            )}
          </nav>
          <h3>{t('آخر 50 عملية في الشهر')}</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('العملية')}</th>
                  <th>{t('العنصر')}</th>
                  <th>{t('التاريخ')}</th>
                </tr>
              </thead>
              <tbody>
                {data.details.events.map((event) => (
                  <tr key={event.id}>
                    <td>{t(contributionLabels[event.actionKey] ?? event.actionKey)}</td>
                    <td>{event.entityId ?? event.entityType}</td>
                    <td>{date(event.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
