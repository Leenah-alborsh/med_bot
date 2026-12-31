import { serverApi } from '../../../src/lib/server-api';
import { DistributionChart } from '../../../src/components/distribution-chart';
import { getT } from '../../../src/lib/i18n-server';
const contentTypeLabels: Record<string, string> = { TEXT: 'نص', LINK: 'رابط', FILE: 'ملف' };
type Usage = {
  mostUsedCourses: Array<{ courseId: string; nameAr: string; count: number }>;
  mostOpened: Array<{ id: string; titleAr: string; contentType: string; count: number }>;
};
const text = {
  eyebrow: 'تحليلات الاستخدام',
  title: 'المحتوى الأكثر استخداماً',
  courses: 'المواد الأكثر استخداماً',
  content: 'المحتوى الأكثر فتحاً',
  empty: 'لا توجد بيانات استخدام بعد.',
};
export default async function Page() {
  const t = await getT();
  const data = await serverApi<Usage>('content-usage');
  return (
    <main className="page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{t(text.eyebrow)}</p>
          <h1>{t(text.title)}</h1>
        </div>
      </header>
      <DistributionChart
        title={t(text.courses)}
        unit={t('زيارة')}
        allowDonut={false}
        items={data.mostUsedCourses.map((row) => ({
          id: row.courseId,
          label: row.nameAr,
          value: row.count,
        }))}
      />
      <section className="two-column">
        <div>
          <h2>{t(text.courses)}</h2>
          <div className="table-wrap">
            <table>
              <tbody>
                {data.mostUsedCourses.map((r) => (
                  <tr key={r.courseId}>
                    <td>{r.nameAr}</td>
                    <td>{r.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.mostUsedCourses.length && <div className="empty-state">{t(text.empty)}</div>}
          </div>
        </div>
        <div>
          <h2>{t(text.content)}</h2>
          <div className="table-wrap">
            <table>
              <tbody>
                {data.mostOpened.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.titleAr}
                      <span className="table-subtitle">
                        {t(contentTypeLabels[r.contentType] ?? r.contentType)}
                      </span>
                    </td>
                    <td>{r.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.mostOpened.length && <div className="empty-state">{t(text.empty)}</div>}
          </div>
        </div>
      </section>
    </main>
  );
}
