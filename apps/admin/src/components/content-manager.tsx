'use client';
import {
  Archive,
  ArchiveRestore,
  Copy,
  Link2,
  Paperclip,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { clientApi, clientUpload } from '../lib/client-api';
import { uploadTooLargeMessage } from '../lib/upload-limits';
import { newDraftUrl } from '../lib/content-navigation';
import { useT } from './language-provider';

type Item = {
  source: 'managed_content';
  unifiedId: string;
  id: string;
  titleAr: string;
  titleEn?: string;
  telegramLinkCode?: string;
  sectionId: string;
  bodyText?: string;
  contentCategoryId: string;
  contentCategory: { nameAr: string };
  contentType: 'TEXT' | 'LINK' | 'FILE';
  state: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  displayOrder: number;
  section: {
    nameAr: string;
    course: { id: string; nameAr: string; semester: { id: string; academicYearId: string } };
  };
  attachments: Array<{
    id: string;
    storageProvider: 'TELEGRAM' | 'EXTERNAL_URL';
    originalFilename: string;
    externalUrl?: string;
  }>;
};
type InboxItem = {
  source: 'telegram_inbox';
  unifiedId: string;
  id: string;
  titleAr: string;
  fileName: string;
  mimeType: string;
  fileSize: string;
  needsClassification: true;
};
export type UnifiedContentItem = Item | InboxItem;
export type ContentFilters = Partial<
  Record<
    | 'yearId'
    | 'semesterId'
    | 'courseId'
    | 'sectionId'
    | 'contentCategoryId'
    | 'type'
    | 'state'
    | 'search',
    string
  >
>;
type Option = {
  id: string;
  nameAr: string;
  academicYearId?: string;
  semesterId?: string;
  courseId?: string;
  sectionId?: string;
  hasSections?: boolean;
  courseHasSections?: boolean;
  isActive?: boolean;
  archivedAt?: string | null;
};
type Section = Option;
const contentTypeLabels = { TEXT: 'نص', LINK: 'رابط', FILE: 'ملف' } as const;
const stateLabels = { DRAFT: 'مسودة', PUBLISHED: 'منشور', ARCHIVED: 'مؤرشف' } as const;
type ContentType = 'TEXT' | 'LINK' | 'FILE';

function formText(data: FormData, name: string) {
  const value = data.get(name);
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function formContentType(data: FormData): ContentType {
  const value = formText(data, 'contentType');
  return value === 'LINK' || value === 'FILE' ? value : 'TEXT';
}
export function ContentManager({
  items,
  categories,
  sections,
  courses,
  semesters,
  years,
  total,
  page,
  pageSize,
  filters,
  inboxAvailable,
  maxUploadBytes,
  uploadBaseUrl,
}: {
  items: UnifiedContentItem[];
  total: number;
  page: number;
  pageSize: number;
  filters: ContentFilters;
  inboxAvailable: boolean;
  maxUploadBytes: number;
  uploadBaseUrl?: string;
  categories: Option[];
  sections: Section[];
  courses: Option[];
  semesters: Option[];
  years: Option[];
}) {
  const t = useT();
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<Item | null>(null);
  const [createCourseId, setCreateCourseId] = useState('');
  const [createSectionId, setCreateSectionId] = useState('');
  const [editingCourseId, setEditingCourseId] = useState('');
  const [editingSectionId, setEditingSectionId] = useState('');
  const [createContentType, setCreateContentType] = useState<ContentType>('TEXT');
  const [creating, setCreating] = useState(false);
  const filterYearId = filters.yearId ?? '';
  const filterSemesterId = filters.semesterId ?? '';
  const filterCourseId = filters.courseId ?? '';
  const filterCategoryId = filters.contentCategoryId ?? '';
  function contentUrl(nextPage: number, updates: ContentFilters = {}) {
    const query = new URLSearchParams({ page: String(nextPage) });
    for (const [key, value] of Object.entries({ ...filters, ...updates })) {
      if (value) query.set(key, value);
    }
    return `/content?${query}`;
  }
  function changeFilters(updates: ContentFilters) {
    setEditing(null);
    router.push(contentUrl(1, updates));
  }
  const visibleSemesters = semesters.filter(
    (semester) => !filterYearId || semester.academicYearId === filterYearId,
  );
  const visibleCourses = courses.filter(
    (course) =>
      (!filterYearId || course.academicYearId === filterYearId) &&
      (!filterSemesterId || course.semesterId === filterSemesterId),
  );
  const createCourse = courses.find((course) => course.id === createCourseId);
  const availableCreateCourses = courses.filter(
    (course) => course.isActive !== false && !course.archivedAt,
  );
  const createCourseSections = sections.filter(
    (section) =>
      section.courseId === createCourseId && section.isActive !== false && !section.archivedAt,
  );
  const effectiveCreateSectionId =
    createCourse?.hasSections === false ? (createCourseSections[0]?.id ?? '') : createSectionId;
  const editingCourse = courses.find((course) => course.id === editingCourseId);
  const editingCourseSections = sections.filter((section) => section.courseId === editingCourseId);
  const effectiveEditingSectionId =
    editingCourse?.hasSections === false
      ? editing?.section.course.id === editingCourseId
        ? editing.sectionId
        : (editingCourseSections[0]?.id ?? '')
      : editingSectionId;
  const createCategories = categories.filter(
    (category) =>
      category.sectionId === effectiveCreateSectionId &&
      category.isActive !== false &&
      !category.archivedAt,
  );
  const editCategories = categories.filter(
    (category) => category.sectionId === effectiveEditingSectionId,
  );
  const visibleCategories = categories.filter((category) => {
    const section = sections.find((item) => item.id === category.sectionId);
    return (
      (!filterCourseId || section?.courseId === filterCourseId) &&
      (!filters.sectionId || category.sectionId === filters.sectionId)
    );
  });
  const filteredItems = items.filter((item): item is Item => item.source === 'managed_content');
  const inboxItems = items.filter((item): item is InboxItem => item.source === 'telegram_inbox');
  async function uploadFiles(id: string, files: File[], progressKey: string) {
    const oversized = files.find((file) => file.size > maxUploadBytes);
    if (oversized) {
      throw new Error(uploadTooLargeMessage(maxUploadBytes));
    }
    for (const [index, file] of files.entries()) {
      const payload = new FormData();
      payload.append('originalFilename', file.name);
      payload.append('file', file);
      setUploadProgress((current) => ({
        ...current,
        [progressKey]: Math.round((index / files.length) * 100),
      }));
      const { ticket } = await clientApi<{ ticket: string }>(`content/${id}/upload-ticket`, {
        method: 'POST',
      });
      await clientUpload(
        `content-upload/${id}`,
        payload,
        (value) =>
          setUploadProgress((current) => ({
            ...current,
            [progressKey]: Math.round(((index + value / 100) / files.length) * 100),
          })),
        ticket,
        uploadBaseUrl,
      );
    }
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const files = data
      .getAll('files')
      .filter((value): value is File => value instanceof File && value.size > 0);
    let createdItem: { id: string; sectionId: string; titleAr: string } | null = null;
    setCreating(true);
    try {
      const contentType = formContentType(data);
      const bodyText = formText(data, 'bodyText');
      if (contentType === 'TEXT' && !bodyText) {
        setMessage(t('النص مطلوب عند اختيار محتوى نصي.'));
        return;
      }
      const item = await clientApi<{ id: string; sectionId: string; titleAr: string }>('content', {
        method: 'POST',
        body: JSON.stringify({
          sectionId: formText(data, 'sectionId'),
          courseId: createCourse?.hasSections === false ? createCourseId : undefined,
          titleAr: formText(data, 'titleAr'),
          titleEn: formText(data, 'titleEn'),
          contentCategoryId: formText(data, 'contentCategoryId'),
          contentType,
          bodyText,
          displayOrder: Number(formText(data, 'displayOrder') ?? 0),
        }),
      });
      createdItem = item;
      const externalUrl = data.get('externalUrl');
      const url = typeof externalUrl === 'string' ? externalUrl.trim() : '';
      if (url)
        await clientApi(`content/${item.id}/attachments`, {
          method: 'POST',
          body: JSON.stringify({
            storageProvider: 'EXTERNAL_URL',
            originalFilename: 'external-link',
            externalUrl: url,
            mimeType: 'text/uri-list',
            fileSize: 0,
          }),
        });
      if (files.length) await uploadFiles(item.id, files, 'create');
      form.reset();
      setCreateCourseId('');
      setCreateSectionId('');
      setCreateContentType('TEXT');
      setMessage(
        files.length > 1
          ? t('تم حفظ المحتوى كمسودة ورفع {0} ملفات إلى Telegram.', [files.length])
          : files.length === 1
            ? t('تم حفظ المحتوى كمسودة ورفع الملف إلى Telegram.')
            : t('تم إنشاء المحتوى كمسودة.'),
      );
      router.push(newDraftUrl(item));
      router.refresh();
    } catch (error) {
      const detail = error instanceof Error ? t(error.message) : t('حدث خطأ غير متوقع.');
      setMessage(
        createdItem
          ? t('تم إنشاء المسودة، لكن تعذر إكمال رفع جميع الملفات: {0}', [detail])
          : t('تعذر إنشاء المحتوى: {0}', [detail]),
      );
      if (createdItem) {
        router.push(newDraftUrl(createdItem));
        router.refresh();
      }
    } finally {
      setCreating(false);
      setUploadProgress((current) => {
        const next = { ...current };
        delete next.create;
        return next;
      });
    }
  }
  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const data = new FormData(event.currentTarget);
    try {
      const contentType = formContentType(data);
      const bodyText = formText(data, 'bodyText');
      if (contentType === 'TEXT' && !bodyText) {
        setMessage(t('النص مطلوب عند اختيار محتوى نصي.'));
        return;
      }
      await clientApi(`content/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          sectionId:
            formText(data, 'sectionId') === editing.sectionId
              ? undefined
              : formText(data, 'sectionId'),
          titleAr: formText(data, 'titleAr'),
          titleEn: formText(data, 'titleEn'),
          contentCategoryId:
            formText(data, 'contentCategoryId') === editing.contentCategoryId
              ? undefined
              : formText(data, 'contentCategoryId'),
          contentType,
          bodyText,
          displayOrder: Number(formText(data, 'displayOrder') ?? 0),
        }),
      });
      setEditing(null);
      setEditingCourseId('');
      setEditingSectionId('');
      setMessage(t('تم حفظ تعديلات المحتوى.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر تعديل المحتوى.'));
    }
  }
  async function remove(id: string) {
    if (!confirm(t('سيُحذف المحتوى وملفاته نهائيًا. هل أنت متأكد؟'))) return;
    try {
      await clientApi(`content/${id}`, { method: 'DELETE' });
      setEditing(null);
      setMessage(t('تم حذف المحتوى.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر حذف المحتوى.'));
    }
  }
  async function state(id: string, next: 'PUBLISHED' | 'ARCHIVED') {
    if (next === 'ARCHIVED' && !confirm(t('هل تريد أرشفة هذا المحتوى؟'))) return;
    try {
      await clientApi(`content/${id}/state`, {
        method: 'POST',
        body: JSON.stringify({ state: next }),
      });
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر تحديث الحالة.'));
    }
  }
  async function restore(id: string) {
    try {
      await clientApi(`content/${id}/state`, {
        method: 'POST',
        body: JSON.stringify({ state: 'DRAFT' }),
      });
      setMessage(t('تمت استعادة المحتوى كمسودة.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذرت استعادة المحتوى.'));
    }
  }
  async function addLink(id: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const rawUrl = data.get('externalUrl');
    const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    try {
      await clientApi(`content/${id}/attachments`, {
        method: 'POST',
        body: JSON.stringify({
          storageProvider: 'EXTERNAL_URL',
          originalFilename: 'external-link',
          externalUrl: url,
          mimeType: 'text/uri-list',
          fileSize: 0,
        }),
      });
      form.reset();
      setMessage(t('تمت إضافة الرابط.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذرت إضافة الرابط.'));
    }
  }
  async function copyLinkCode(code: string) {
    await navigator.clipboard.writeText(code);
    setMessage(t('تم نسخ رمز ربط تيليجرام.'));
  }
  async function upload(id: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const selected = form.elements.namedItem('file');
    const files = selected instanceof HTMLInputElement ? Array.from(selected.files ?? []) : [];
    if (!files.length) return;
    try {
      await uploadFiles(id, files, id);
      setMessage(
        files.length > 1
          ? t('تم رفع {0} ملفات وحفظها في Telegram.', [files.length])
          : t('تم رفع الملف وحفظه في Telegram.'),
      );
      form.reset();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر رفع الملفات.'));
    } finally {
      setUploadProgress((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
  }
  return (
    <main className="page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{t('المكتبة التعليمية')}</p>
          <h1>{t('المحتوى والملفات')}</h1>
          <p className="muted">
            {t(
              'روابط المرفقات تتيح عرض الملف أو تنزيله. الملفات التي يتعذر تنزيلها من تليجرام قد تفتح منشورها الأصلي لمن لديه صلاحية القناة.',
            )}
          </p>
          <p className="muted">{t('أنشئ المحتوى، أرفق موارده، ثم انشره للطلاب.')}</p>
        </div>
        {Object.values(filters).some(Boolean) && (
          <Link
            href="/content"
            className="icon-button"
            title={t('مسح الفلاتر')}
            aria-label={t('مسح الفلاتر')}
          >
            <X size={18} />
          </Link>
        )}
      </header>
      {!inboxAvailable && (
        <p className="notice" role="status">
          {t('ملفات Telegram الواردة غير متاحة حاليًا.')}
        </p>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <section className="flow-filters content-filters" aria-label={t('فلاتر المحتوى')}>
        <label>
          {t('السنة الدراسية')}
          <select
            value={filterYearId}
            onChange={(event) => {
              changeFilters({
                yearId: event.target.value,
                semesterId: '',
                courseId: '',
                sectionId: '',
                contentCategoryId: '',
              });
            }}
          >
            <option value="">{t('كل السنوات')}</option>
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
            value={filterSemesterId}
            onChange={(event) => {
              changeFilters({
                semesterId: event.target.value,
                courseId: '',
                sectionId: '',
                contentCategoryId: '',
              });
            }}
          >
            <option value="">{t('كل الفصول')}</option>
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
            value={filterCourseId}
            onChange={(event) =>
              changeFilters({ courseId: event.target.value, sectionId: '', contentCategoryId: '' })
            }
          >
            <option value="">{t('كل المواد')}</option>
            {visibleCourses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.nameAr}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('نوع المحتوى')}
          <select
            value={filterCategoryId}
            onChange={(event) => changeFilters({ contentCategoryId: event.target.value })}
          >
            <option value="">{t('كل الأنواع')}</option>
            {visibleCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.nameAr}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section className="flow-filters content-filters" aria-label={t('فلاتر إضافية')}>
        <label>
          {t('القسم')}
          <select
            value={filters.sectionId ?? ''}
            onChange={(event) =>
              changeFilters({ sectionId: event.target.value, contentCategoryId: '' })
            }
          >
            <option value="">{t('كل الأقسام')}</option>
            {sections
              .filter((section) => !filterCourseId || section.courseId === filterCourseId)
              .map((section) => (
                <option key={section.id} value={section.id}>
                  {section.nameAr}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t('صيغة المحتوى')}
          <select
            value={filters.type ?? ''}
            onChange={(event) => changeFilters({ type: event.target.value })}
          >
            <option value="">{t('كل الصيغ')}</option>
            {Object.entries(contentTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('الحالة')}
          <select
            value={filters.state ?? ''}
            onChange={(event) => changeFilters({ state: event.target.value })}
          >
            <option value="">{t('كل الحالات')}</option>
            {Object.entries(stateLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section className="workspace-grid content-workspace">
        <div className="content-list">
          {inboxItems.map((item) => (
            <article className="content-row" key={item.unifiedId}>
              <div>
                <div className="row-title">
                  <strong>{item.titleAr}</strong>
                  <span className="badge">{t('بحاجة إلى تصنيف')}</span>
                </div>
                <span className="muted">Telegram · {item.mimeType}</span>
              </div>
              <div className="row-actions action-cluster">
                <Link
                  className="icon-button"
                  title={t('تصنيف الملف')}
                  aria-label={t('تصنيف {0}', [item.fileName])}
                  href={`/telegram-inbox?${new URLSearchParams({ search: item.fileName })}`}
                >
                  <FilePlus2 size={17} />
                </Link>
              </div>
            </article>
          ))}
          {filteredItems
            .filter((item) => item.state !== 'ARCHIVED')
            .map((item) => (
              <article className="content-row" key={item.unifiedId}>
                <div>
                  <div className="row-title">
                    <strong>{item.titleAr}</strong>
                    <span className="badge" data-state={item.state.toLowerCase()}>
                      {t(stateLabels[item.state])}
                    </span>
                  </div>
                  <span className="muted">
                    {item.section.course.nameAr} / {item.section.nameAr} ·{' '}
                    {item.contentCategory.nameAr} · {t(contentTypeLabels[item.contentType])}
                  </span>
                </div>
                <div className="row-actions action-cluster">
                  <button
                    className="icon-button"
                    title={t('تعديل')}
                    aria-label={t('تعديل')}
                    onClick={() => {
                      setEditing(item);
                      setEditingCourseId(item.section.course.id);
                      setEditingSectionId(item.sectionId);
                    }}
                  >
                    <Pencil size={17} />
                  </button>
                  {item.state !== 'PUBLISHED' && (
                    <button
                      className="icon-button success"
                      title={t('نشر')}
                      onClick={() => void state(item.id, 'PUBLISHED')}
                    >
                      <Send size={17} />
                    </button>
                  )}
                  <button
                    className="icon-button archive"
                    title={t('أرشفة')}
                    aria-label={t('أرشفة')}
                    onClick={() => void state(item.id, 'ARCHIVED')}
                    disabled={item.state === 'ARCHIVED'}
                  >
                    <Archive size={17} />
                  </button>
                  <button
                    className="icon-button danger"
                    title={item.state === 'ARCHIVED' ? t('حذف نهائي') : t('أرشف المحتوى أولًا')}
                    aria-label={t('حذف نهائي')}
                    onClick={() => void remove(item.id)}
                    disabled={item.state !== 'ARCHIVED'}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                {editing?.id === item.id && (
                  <form className="inline-editor form" onSubmit={saveEdit}>
                    <div className="section-title">
                      <Pencil size={17} />
                      <h2>{t('تعديل المحتوى')}</h2>
                      <button
                        className="icon-button dismiss"
                        type="button"
                        title={t('إلغاء')}
                        onClick={() => {
                          setEditing(null);
                          setEditingCourseId('');
                          setEditingSectionId('');
                        }}
                      >
                        <X size={17} />
                      </button>
                    </div>
                    <div className="compact-form-grid">
                      <label>
                        {t('المادة')}
                        <select
                          value={editingCourseId}
                          onChange={(event) => {
                            setEditingCourseId(event.target.value);
                            setEditingSectionId('');
                          }}
                          required
                        >
                          {courses.map((course) => (
                            <option key={course.id} value={course.id}>
                              {course.nameAr}
                            </option>
                          ))}
                        </select>
                      </label>
                      {editingCourse?.hasSections === false ? (
                        <input type="hidden" name="sectionId" value={effectiveEditingSectionId} />
                      ) : (
                        <label>
                          {t('القسم')}
                          <select
                            name="sectionId"
                            value={editingSectionId}
                            onChange={(event) => setEditingSectionId(event.target.value)}
                            required
                          >
                            <option value="">{t('اختر القسم')}</option>
                            {editingCourseSections.map((section) => (
                              <option key={section.id} value={section.id}>
                                {section.nameAr}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <label>
                        {t('نوع المحتوى')}
                        <select
                          name="contentCategoryId"
                          defaultValue={editing.contentCategoryId}
                          required
                        >
                          {editCategories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.nameAr}
                            </option>
                          ))}
                        </select>
                      </label>{' '}
                      <label>
                        {t('العنوان بالعربية')}
                        <input name="titleAr" defaultValue={editing.titleAr} required />
                      </label>
                      <label>
                        {t('العنوان بالإنجليزية')}
                        <input name="titleEn" defaultValue={editing.titleEn ?? ''} dir="ltr" />
                      </label>
                      <label>
                        {t('صيغة المحتوى')}
                        <select name="contentType" defaultValue={editing.contentType}>
                          <option value="TEXT">{t('نص')}</option>
                          <option value="LINK">{t('رابط')}</option>
                          <option value="FILE">{t('ملف')}</option>
                        </select>
                      </label>
                      <label>
                        {t('ترتيب العرض')}
                        <input
                          name="displayOrder"
                          type="number"
                          min="0"
                          defaultValue={editing.displayOrder}
                          required
                        />
                      </label>
                    </div>
                    <label>
                      {t('النص أو الوصف')}
                      <textarea name="bodyText" rows={4} defaultValue={editing.bodyText ?? ''} />
                    </label>
                    <div className="form-actions">
                      <button className="primary" type="submit">
                        <Save size={17} /> {t('حفظ التعديلات')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(null);
                          setEditingCourseId('');
                          setEditingSectionId('');
                        }}
                      >
                        {t('إلغاء')}
                      </button>
                    </div>
                  </form>
                )}
                {item.contentType === 'FILE' && item.telegramLinkCode && (
                  <div className="inline-upload">
                    <code dir="ltr">{item.telegramLinkCode}</code>
                    <button type="button" onClick={() => void copyLinkCode(item.telegramLinkCode!)}>
                      <Copy size={16} />
                      Copy
                    </button>
                  </div>
                )}
                {item.contentType === 'FILE' && (
                  <form className="inline-upload" onSubmit={(event) => void upload(item.id, event)}>
                    <label>
                      <Paperclip size={16} />
                      <span>{t('إرفاق ملف')}</span>
                      <input
                        name="file"
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,image/*,audio/*,video/mp4,video/webm"
                        multiple
                        required
                      />
                    </label>
                    <button type="submit" disabled={uploadProgress[item.id] !== undefined}>
                      {uploadProgress[item.id] === undefined
                        ? t('رفع')
                        : uploadProgress[item.id] === 100
                          ? t('جارٍ الحفظ في تليجرام')
                          : t('رفع {0}%', [uploadProgress[item.id] ?? 0])}
                    </button>
                  </form>
                )}
                {item.contentType === 'LINK' && (
                  <form
                    className="inline-upload"
                    onSubmit={(event) => void addLink(item.id, event)}
                  >
                    <label>
                      <Link2 size={16} />
                      <span>{t('إضافة رابط آخر')}</span>
                      <input
                        name="externalUrl"
                        type="url"
                        dir="ltr"
                        placeholder="https://"
                        required
                      />
                    </label>
                    <button type="submit">{t('إضافة')}</button>
                  </form>
                )}
                {!!item.attachments.length && (
                  <ul aria-label={t('الملفات المرفقة')}>
                    {item.attachments.map((file) => (
                      <li key={file.id}>
                        <a
                          href={`/api/backend/content/${item.id}/attachments/${file.id}/open`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t('فتح الملف:')} {file.originalFilename}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          {!inboxItems.length && !filteredItems.some((item) => item.state !== 'ARCHIVED') && (
            <div className="empty-state">{t('لا يوجد محتوى نشط. ابدأ من النموذج المجاور.')}</div>
          )}
          {filteredItems.some((item) => item.state === 'ARCHIVED') && (
            <details className="archive-drawer">
              <summary>
                <Archive size={17} /> {t('المحتوى المؤرشف')}{' '}
                <span>{filteredItems.filter((item) => item.state === 'ARCHIVED').length}</span>
              </summary>
              <div className="archive-list">
                {filteredItems
                  .filter((item) => item.state === 'ARCHIVED')
                  .map((item) => (
                    <div className="archive-item" key={item.unifiedId}>
                      <div>
                        <strong>{item.titleAr}</strong>
                        <small>
                          {item.section.course.nameAr} / {item.section.nameAr}
                        </small>
                      </div>
                      <div className="row-actions">
                        <button
                          className="icon-button success"
                          title={t('استعادة كمسودة')}
                          onClick={() => void restore(item.id)}
                        >
                          <ArchiveRestore size={17} />
                        </button>
                        <button
                          className="icon-button danger"
                          title={t('حذف نهائي')}
                          onClick={() => void remove(item.id)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </details>
          )}
          <nav className="pagination" aria-label={t('صفحات المحتوى')}>
            <button
              type="button"
              className="icon-button"
              title={t('الصفحة السابقة')}
              disabled={page <= 1}
              onClick={() => router.push(contentUrl(page - 1))}
            >
              <ChevronRight className="directional-icon" size={17} />
            </button>
            <span>
              {page} / {Math.max(1, Math.ceil(total / pageSize))} · {total}
            </span>
            <button
              type="button"
              className="icon-button"
              title={t('الصفحة التالية')}
              disabled={page * pageSize >= total}
              onClick={() => router.push(contentUrl(page + 1))}
            >
              <ChevronLeft className="directional-icon" size={17} />
            </button>
          </nav>
        </div>
        <form className="editor-panel form" onSubmit={create}>
          <div className="section-title">
            <Plus size={18} />
            <h2>{t('محتوى جديد')}</h2>
          </div>
          <label>
            {t('المادة')}
            <select
              value={createCourseId}
              onChange={(event) => {
                setCreateCourseId(event.target.value);
                setCreateSectionId('');
              }}
              required
            >
              <option value="">{t('اختر المادة')}</option>
              {availableCreateCourses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.nameAr}
                </option>
              ))}
            </select>
          </label>
          {createCourse?.hasSections === false ? (
            <input type="hidden" name="sectionId" value={effectiveCreateSectionId} />
          ) : (
            <label>
              {t('القسم')}
              <select
                name="sectionId"
                value={createSectionId}
                onChange={(event) => setCreateSectionId(event.target.value)}
                required
                disabled={!createCourseId}
              >
                <option value="">
                  {createCourseId ? t('اختر القسم') : t('اختر المادة أولًا')}
                </option>
                {createCourseSections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.nameAr}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {t('نوع المحتوى')}
            <select
              name="contentCategoryId"
              required={createCourse?.hasSections !== false}
              disabled={!effectiveCreateSectionId}
            >
              <option value="">
                {createCourse?.hasSections === false
                  ? t('غير مصنف')
                  : effectiveCreateSectionId
                    ? t('اختر نوع المحتوى')
                    : t('اختر المادة أولًا')}
              </option>
              {createCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.nameAr}
                </option>
              ))}
            </select>
          </label>{' '}
          <label>
            {t('العنوان بالعربية')}
            <input name="titleAr" required />
          </label>
          <label>
            {t('العنوان بالإنجليزية')}
            <input name="titleEn" dir="ltr" />
          </label>
          <label>
            {t('صيغة المحتوى')}
            <select
              name="contentType"
              value={createContentType}
              onChange={(event) => setCreateContentType(event.target.value as ContentType)}
              required
            >
              <option value="TEXT">{t('نص')}</option>
              <option value="LINK">{t('رابط')}</option>
              <option value="FILE">{t('ملف')}</option>
            </select>
          </label>
          {createContentType === 'FILE' && (
            <label>
              <span className="field-label-with-icon">
                <Paperclip size={16} /> {t('الملفات (اختياري)')}
              </span>
              <input
                name="files"
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,image/*,audio/*,video/mp4,video/webm"
                multiple
              />
              <small className="muted">
                {t('يمكن اختيار ملف واحد أو عدة ملفات لنفس المحتوى. الحد الأعلى للرفع المباشر')}{' '}
                {maxUploadBytes / 1_000_000}
                {t('MB لكل ملف.')}
              </small>
            </label>
          )}
          <label>
            {t('النص أو الوصف')}
            <textarea name="bodyText" rows={5} />
          </label>
          <label>
            {t('رابط HTTPS (اختياري)')}
            <input name="externalUrl" type="url" dir="ltr" placeholder="https://" />
          </label>
          <label>
            {t('ترتيب العرض')}
            <input name="displayOrder" type="number" min="0" required />
          </label>
          <button className="primary" type="submit" disabled={creating}>
            <Plus size={17} />
            {creating
              ? uploadProgress.create === undefined
                ? t('جارٍ إنشاء المحتوى...')
                : uploadProgress.create === 100
                  ? t('جارٍ الحفظ في تليجرام')
                  : t('رفع الملفات {0}%', [uploadProgress.create])
              : t('حفظ كمسودة')}
          </button>
        </form>
      </section>
    </main>
  );
}
