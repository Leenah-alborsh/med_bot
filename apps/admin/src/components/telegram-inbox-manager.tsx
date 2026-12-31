'use client';

import { Check, FileArchive, FilePlus2, Paperclip, Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { clientApi } from '../lib/client-api';
import { inboxCategories, inboxTargets, type InboxTarget } from '../lib/inbox-classification';
import { useT } from './language-provider';

type InboxFile = {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: string;
  mediaType: string;
  receivedAt: string;
};

type Option = {
  id: string;
  nameAr: string;
  academicYearId?: string;
  semesterId?: string;
  courseId?: string;
  sectionId?: string;
  hasSections?: boolean;
};

type Props = {
  items: InboxFile[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  years: Option[];
  semesters: Option[];
  courses: Option[];
  sections: Option[];
  categories: Option[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canPublish: boolean;
  classificationReady: boolean;
};

function formatSize(value: string) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return 'غير معروف';
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function TelegramInboxManager({
  items,
  total,
  page,
  pageSize,
  search,
  years,
  semesters,
  courses,
  sections,
  categories,
  canCreate,
  canUpdate,
  canDelete,
  canPublish,
  classificationReady,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState('');
  const [yearId, setYearId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [courseChoice, setCourseChoice] = useState('');
  const [sectionChoice, setSectionChoice] = useState('');
  const [mode, setMode] = useState<'create' | 'attach'>(canCreate ? 'create' : 'attach');
  const [categoryId, setCategoryId] = useState('');
  const [contentId, setContentId] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [targetResult, setTargetResult] = useState<{
    categoryId: string;
    items?: InboxTarget[];
  } | null>(null);
  const selected = items.find((item) => item.id === selectedId);
  const visibleSemesters = semesters.filter((item) => item.academicYearId === yearId);
  const visibleCourses = courses.filter((item) => item.semesterId === semesterId);
  const selectedCourse = courses.find((item) => item.id === courseChoice);
  const hasSections = selectedCourse?.hasSections !== false;
  const visibleSections = sections.filter((item) => item.courseId === courseChoice);
  const visibleCategories = inboxCategories(
    categories,
    sections,
    courseChoice,
    sectionChoice,
    hasSections,
  );
  const validCategory = visibleCategories.some((item) => item.id === categoryId);
  const targetCategory =
    selected && canUpdate && classificationReady && mode === 'attach' && validCategory
      ? categoryId
      : '';
  const currentTargets = targetResult?.categoryId === targetCategory ? targetResult : null;
  const visibleTargets = currentTargets?.items ?? [];
  const validTarget = visibleTargets.some((item) => item.id === contentId);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (!targetCategory) return;
    const controller = new AbortController();
    void inboxTargets(targetCategory, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setTargetResult({ categoryId: targetCategory, items });
      })
      .catch(() => {
        if (!controller.signal.aborted) setTargetResult({ categoryId: targetCategory });
      });
    return () => controller.abort();
  }, [targetCategory]);

  function resetPathAfterYear(value: string) {
    setYearId(value);
    setSemesterId('');
    setCourseChoice('');
    setSectionChoice('');
    resetCategory();
  }
  function resetCategory() {
    setCategoryId('');
    setContentId('');
    setTargetResult(null);
  }

  async function deleteFile(item: InboxFile) {
    if (saving || !confirm(t('حذف «{0}» من الملفات الواردة؟', [item.fileName]))) return;

    setSaving(true);
    setMessage('');
    try {
      await clientApi(`telegram-inbox/${item.id}`, { method: 'DELETE' });
      if (selectedId === item.id) setSelectedId('');
      setMessage(t('تم حذف الملف من قائمة الوارد.'));
      if (page > 1 && total - 1 <= (page - 1) * pageSize) {
        router.replace(`?page=${page - 1}&search=${encodeURIComponent(search)}`);
      } else {
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذّر حذف الملف.'));
    } finally {
      setSaving(false);
    }
  }

  async function classify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !classificationReady ||
      !selected ||
      saving ||
      !validCategory ||
      (mode === 'attach' && !validTarget)
    )
      return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const publish = mode === 'create' && submitter?.value === 'publish' && canPublish;
    const body: Record<string, unknown> =
      mode === 'attach'
        ? { contentItemId: contentId }
        : {
            courseId: courseChoice,
            sectionId: hasSections ? sectionChoice : undefined,
            contentCategoryId: categoryId,
            titleAr: data.get('titleAr'),
            titleEn: data.get('titleEn') || undefined,
            descriptionAr: data.get('descriptionAr') || undefined,
            displayOrder: Number(data.get('displayOrder')),
            publish,
          };

    setSaving(true);
    setMessage('');
    try {
      await clientApi(`telegram-inbox/${selected.id}/classify-existing`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSelectedId('');
      setMessage(
        mode === 'attach'
          ? t('تم إرفاق الملف بالمحتوى المحدد.')
          : publish
            ? t('تم تصنيف الملف ونشره.')
            : t('تم تصنيف الملف وحفظه كمسودة.'),
      );
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر تصنيف الملف.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page">
      <header className="page-heading inbox-heading">
        <div>
          <p className="eyebrow">{t('وارد قناة تيليجرام')}</p>
          <h1>{t('الملفات الواردة')}</h1>
          <p className="muted">{t('ملفات قناة التخزين التي لم تُربط بالمحتوى بعد.')}</p>
        </div>
        <span className="metric-inline">
          {total} {t('غير مصنف')}
        </span>
      </header>

      {!classificationReady && (
        <p className="notice" role="status">
          {t('تصنيف الملفات غير متاح مؤقتاً لحين اكتمال تحديث الخادم. الملفات الواردة محفوظة.')}
        </p>
      )}

      {message ? (
        <p className="notice" role="status">
          {message}
        </p>
      ) : null}

      <form className="inbox-search" method="get">
        <Search size={18} />
        <input name="search" defaultValue={search} placeholder={t('ابحث بالاسم أو النوع')} />
        <button type="submit">{t('بحث')}</button>
      </form>

      <section className="inbox-workspace">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('الملف')}</th>
                <th>{t('النوع')}</th>
                <th>{t('الحجم')}</th>
                <th>{t('تاريخ الوصول')}</th>
                <th aria-label={t('إجراء')} />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} data-selected={selectedId === item.id}>
                  <td>
                    <strong>{item.fileName}</strong>
                    <span className="table-subtitle">{item.mediaType}</span>
                    {canDelete && (
                      <button
                        className="danger"
                        type="button"
                        disabled={saving}
                        aria-label={t('حذف {0} من الملفات الواردة', [item.fileName])}
                        onClick={() => void deleteFile(item)}
                      >
                        {t('حذف')}
                      </button>
                    )}
                  </td>
                  <td>{item.mimeType}</td>
                  <td dir="ltr">{t(formatSize(item.fileSize))}</td>
                  <td>
                    {new Date(item.receivedAt).toLocaleString(t.lang === 'en' ? 'en-GB' : 'ar-PS', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: 'Asia/Hebron',
                    })}
                  </td>
                  <td>
                    {(canCreate || canUpdate) && (
                      <button
                        className="icon-button"
                        type="button"
                        disabled={saving || !classificationReady}
                        title={t('تصنيف')}
                        aria-label={t('تصنيف {0}', [item.fileName])}
                        onClick={() => {
                          setSelectedId(item.id);
                          setMessage('');
                        }}
                      >
                        <FilePlus2 size={17} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length ? <p className="empty-state">{t('لا توجد ملفات غير مصنفة.')}</p> : null}
        </div>

        {selected ? (
          <form
            key={`${selected.id}-${mode}`}
            className="editor-panel form inbox-classifier"
            onSubmit={classify}
          >
            <div className="section-title">
              <FileArchive size={18} />
              <div>
                <h2>{t('تصنيف الملف')}</h2>
                <small>{selected.fileName}</small>
              </div>
              <button
                className="icon-button dismiss"
                type="button"
                title={t('إغلاق')}
                aria-label={t('إغلاق التصنيف')}
                disabled={saving}
                onClick={() => setSelectedId('')}
              >
                <X size={18} />
              </button>
            </div>
            <fieldset
              className="inbox-classification-fields"
              disabled={saving || !classificationReady}
            >
              {canCreate && canUpdate && (
                <div className="classification-mode" role="group" aria-label={t('طريقة ربط الملف')}>
                  <button
                    type="button"
                    aria-pressed={mode === 'create'}
                    onClick={() => setMode('create')}
                  >
                    <FilePlus2 size={16} />
                    {t('ملف جديد')}
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'attach'}
                    onClick={() => setMode('attach')}
                  >
                    <Paperclip size={16} />
                    {t('محتوى موجود')}
                  </button>
                </div>
              )}
              <label>
                {t('السنة الدراسية')}
                <select
                  aria-label={t('السنة الدراسية')}
                  value={yearId}
                  onChange={(event) => resetPathAfterYear(event.target.value)}
                  required
                >
                  <option value="">{t('اختر السنة')}</option>
                  {years.map((year) => (
                    <option key={year.id} value={year.id}>
                      {year.nameAr}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('الفصل الدراسي')}
                <select
                  aria-label={t('الفصل الدراسي')}
                  value={semesterId}
                  onChange={(event) => {
                    setSemesterId(event.target.value);
                    setCourseChoice('');
                    setSectionChoice('');
                    resetCategory();
                  }}
                  required
                  disabled={!yearId}
                >
                  <option value="">{t('اختر الفصل')}</option>
                  {visibleSemesters.map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.nameAr}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('المادة')}
                <select
                  aria-label={t('المادة')}
                  value={courseChoice}
                  onChange={(event) => {
                    setCourseChoice(event.target.value);
                    setSectionChoice('');
                    resetCategory();
                  }}
                  required
                  disabled={!semesterId}
                >
                  <option value="">{t('اختر المادة')}</option>
                  {visibleCourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.nameAr}
                    </option>
                  ))}
                </select>
              </label>

              {courseChoice && hasSections ? (
                <label>
                  {t('القسم')}
                  <select
                    aria-label={t('القسم')}
                    value={sectionChoice}
                    onChange={(event) => {
                      setSectionChoice(event.target.value);
                      resetCategory();
                    }}
                    required
                  >
                    <option value="">{t('اختر القسم')}</option>
                    {visibleSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.nameAr}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label>
                {t('نوع المحتوى')}
                <select
                  aria-label={t('نوع المحتوى')}
                  value={categoryId}
                  required
                  disabled={!courseChoice || (hasSections && !sectionChoice)}
                  onChange={(event) => {
                    setCategoryId(event.target.value);
                    setContentId('');
                    setTargetResult(null);
                  }}
                >
                  <option value="">{t('اختر نوع المحتوى')}</option>
                  {visibleCategories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nameAr}
                    </option>
                  ))}
                </select>
              </label>
              {courseChoice && (!hasSections || sectionChoice) && !visibleCategories.length && (
                <p className="form-message">{t('لا توجد أنواع محتوى متاحة في هذا المسار.')}</p>
              )}
              {mode === 'attach' ? (
                <>
                  <label>
                    {t('المحتوى')}
                    <select
                      aria-label={t('المحتوى')}
                      value={contentId}
                      required
                      disabled={!visibleTargets.length}
                      onChange={(event) => setContentId(event.target.value)}
                    >
                      <option value="">{t('اختر المحتوى')}</option>
                      {visibleTargets.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.titleAr}
                          {item.state === 'DRAFT' ? t(' (مسودة)') : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  {targetCategory && !visibleTargets.length && (
                    <p className="form-message" role="status">
                      {!currentTargets
                        ? t('جارٍ تحميل المحتوى…')
                        : currentTargets.items
                          ? t('لا يوجد محتوى ملفات متاح في هذا النوع.')
                          : t('تعذّر تحميل المحتوى. أعيدي اختيار نوع المحتوى للمحاولة مرة أخرى.')}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <label>
                    {t('العنوان')}
                    <input
                      name="titleAr"
                      defaultValue={selected.fileName}
                      maxLength={200}
                      required
                    />
                  </label>
                  <label>
                    {t('العنوان بالإنجليزية')}
                    <input name="titleEn" dir="ltr" />
                  </label>
                  <label>
                    {t('الوصف')}
                    <textarea name="descriptionAr" rows={4} />
                  </label>
                  <label>
                    {t('ترتيب العرض')}
                    <input name="displayOrder" type="number" min="0" max="10000" required />
                  </label>
                </>
              )}
              <div className="form-actions">
                {mode === 'attach' ? (
                  <button
                    className="primary"
                    type="submit"
                    disabled={!validCategory || !validTarget}
                  >
                    <Paperclip size={17} />
                    {t('إرفاق الملف')}
                  </button>
                ) : (
                  <>
                    <button type="submit" value="draft" disabled={!validCategory}>
                      {t('حفظ كمسودة')}
                    </button>
                    {canPublish && (
                      <button
                        className="primary"
                        type="submit"
                        value="publish"
                        disabled={!validCategory}
                      >
                        <Check size={17} /> {t('نشر مباشرة')}
                      </button>
                    )}
                  </>
                )}
              </div>
            </fieldset>
          </form>
        ) : null}
      </section>

      {pageCount > 1 ? (
        <nav className="pagination" aria-label={t('صفحات الملفات الواردة')}>
          {page > 1 ? (
            <a href={`?page=${page - 1}&search=${encodeURIComponent(search)}`}>{t('السابق')}</a>
          ) : (
            <span />
          )}
          <span>
            {t('صفحة')} {page} {t('من')} {pageCount}
          </span>
          {page < pageCount ? (
            <a href={`?page=${page + 1}&search=${encodeURIComponent(search)}`}>{t('التالي')}</a>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </main>
  );
}
