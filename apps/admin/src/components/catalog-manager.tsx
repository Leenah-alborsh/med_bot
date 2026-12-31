'use client';
import { useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { clientApi } from '../lib/client-api';
import { useT } from './language-provider';

type Item = {
  id: string;
  nameAr: string;
  nameEn: string;
  displayOrder: number;
  hasSections?: boolean;
  isActive: boolean;
  academicYearId?: string;
  semesterId?: string;
  courseId?: string;
  sectionId?: string;
  courseHasSections?: boolean;
};
type Option = {
  id: string;
  nameAr: string;
  academicYearId?: string;
  semesterId?: string;
  courseId?: string;
  sectionId?: string;
  hasSections?: boolean;
  courseHasSections?: boolean;
};
type Kind = 'years' | 'semesters' | 'courses' | 'sections' | 'content-types';
const labels: Record<Kind, { title: string; singular: string }> = {
  years: {
    title: 'السنوات الدراسية',
    singular: 'سنة دراسية',
  },
  semesters: { title: 'الفصول', singular: 'فصل' },
  courses: { title: 'المواد', singular: 'مادة' },
  sections: { title: 'الأقسام', singular: 'قسم' },
  'content-types': { title: 'أنواع المحتوى', singular: 'نوع محتوى' },
};
export function CatalogManager({
  kind,
  items,
  parents = [],
  years = [],
  semesters = [],
  courses = [],
  sections = [],
}: {
  kind: Kind;
  items: Item[];
  parents?: Option[];
  years?: Option[];
  semesters?: Option[];
  courses?: Option[];
  sections?: Option[];
}) {
  const t = useT();
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedContentCourseId, setSelectedContentCourseId] = useState('');
  const [filterYearId, setFilterYearId] = useState('');
  const [filterSemesterId, setFilterSemesterId] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('');
  const [filterSectionId, setFilterSectionId] = useState('');
  const [editing, setEditing] = useState<Item | null>(null);
  const visibleParents =
    kind === 'courses'
      ? parents.filter((parent) => parent.academicYearId === selectedYearId)
      : kind === 'sections'
        ? parents.filter(
            (parent) =>
              (!filterYearId || parent.academicYearId === filterYearId) &&
              (!filterSemesterId || parent.semesterId === filterSemesterId),
          )
        : kind === 'content-types'
          ? parents.filter(
              (parent) =>
                (!filterYearId || parent.academicYearId === filterYearId) &&
                (!filterSemesterId || parent.semesterId === filterSemesterId) &&
                (!filterCourseId || parent.courseId === filterCourseId),
            )
          : parents;
  const parentKey =
    kind === 'semesters'
      ? 'academicYearId'
      : kind === 'courses'
        ? 'semesterId'
        : kind === 'sections'
          ? 'courseId'
          : 'sectionId';
  const visibleSemesters = semesters.filter(
    (semester) => !filterYearId || semester.academicYearId === filterYearId,
  );
  const visibleCourses = courses.filter(
    (course) =>
      (!filterYearId || course.academicYearId === filterYearId) &&
      (!filterSemesterId || course.semesterId === filterSemesterId),
  );
  const visibleSections = sections.filter(
    (section) =>
      (!filterYearId || section.academicYearId === filterYearId) &&
      (!filterSemesterId || section.semesterId === filterSemesterId) &&
      (!filterCourseId || section.courseId === filterCourseId),
  );
  const selectedContentCourse = courses.find((course) => course.id === selectedContentCourseId);
  const selectedContentCourseSections = sections.filter(
    (section) => section.courseId === selectedContentCourseId,
  );
  const selectedContentCourseSectionId = selectedContentCourseSections[0]?.id ?? '';
  const filteredItems = items.filter(
    (item) =>
      (!filterYearId || item.academicYearId === filterYearId) &&
      (!filterSemesterId || item.semesterId === filterSemesterId) &&
      (!filterCourseId || item.courseId === filterCourseId) &&
      (!filterSectionId || item.sectionId === filterSectionId),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;
    setMessage('');
    const form = event.currentTarget;
    const data = new FormData(form);
    const body: Record<string, unknown> = {
      nameAr: data.get('nameAr'),
      nameEn: data.get('nameEn'),
      displayOrder: Number(data.get('displayOrder')),
      isActive: true,
    };
    if (kind === 'years') body.number = Number(data.get('number'));
    else if (kind === 'content-types') {
      if (selectedContentCourse?.hasSections === false) body.courseId = selectedContentCourse.id;
      else body.sectionId = data.get('sectionId');
    } else body[parentKey] = data.get(parentKey);
    if (kind === 'courses') body.hasSections = data.get('hasSections') === 'on';
    setCreating(true);
    try {
      const created = await clientApi<Item>(`catalog/${kind}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (kind === 'content-types' && selectedContentCourse) {
        setFilterYearId(selectedContentCourse.academicYearId ?? '');
        setFilterSemesterId(selectedContentCourse.semesterId ?? '');
        setFilterCourseId(selectedContentCourse.id);
        setFilterSectionId(created.sectionId ?? '');
      }
      form.reset();
      setSelectedContentCourseId('');
      setMessage(t('تم الحفظ بنجاح.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر الحفظ.'));
    } finally {
      setCreating(false);
    }
  }
  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const data = new FormData(event.currentTarget);
    try {
      await clientApi(`catalog/${kind.slice(0, -1)}/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          nameAr: data.get('nameAr'),
          nameEn: data.get('nameEn'),
          displayOrder: Number(data.get('displayOrder')),
          ...(kind === 'courses' ? { hasSections: data.get('hasSections') === 'on' } : {}),
        }),
      });
      setEditing(null);
      setMessage(t('تم حفظ التعديلات.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر حفظ التعديلات.'));
    }
  }
  async function archive(id: string) {
    if (!confirm(t('هل تريد أرشفة هذا العنصر؟'))) return;
    try {
      await clientApi(`catalog/${kind.slice(0, -1)}/${id}/archive`, { method: 'POST' });
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذرت الأرشفة.'));
    }
  }
  async function restore(id: string) {
    try {
      await clientApi(`catalog/${kind.slice(0, -1)}/${id}/restore`, { method: 'POST' });
      setMessage(t('تمت استعادة العنصر.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذرت الاستعادة.'));
    }
  }
  async function remove(id: string) {
    if (!confirm(t('سيُحذف هذا العنصر نهائيًا. هل أنت متأكد؟'))) return;
    try {
      await clientApi(`catalog/${kind.slice(0, -1)}/${id}`, { method: 'DELETE' });
      setMessage(t('تم حذف العنصر.'));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? t(error.message) : t('تعذر حذف العنصر.'));
    }
  }
  return (
    <main className="page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{t('الهيكل الأكاديمي')}</p>
          <h1>{t(labels[kind].title)}</h1>
          <p className="muted">{t('إدارة مرتبة وآمنة للمسار الذي يظهر للطلاب.')}</p>
        </div>
      </header>
      {kind !== 'years' && (
        <section className="flow-filters" aria-label={t('فلاتر المسار الأكاديمي')}>
          <label>
            {t('السنة الدراسية')}
            <select
              value={filterYearId}
              onChange={(event) => {
                setFilterYearId(event.target.value);
                setFilterSemesterId('');
                setFilterCourseId('');
                setFilterSectionId('');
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
          {(kind === 'courses' || kind === 'sections' || kind === 'content-types') && (
            <label>
              {t('الفصل الدراسي')}
              <select
                value={filterSemesterId}
                onChange={(event) => {
                  setFilterSemesterId(event.target.value);
                  setFilterCourseId('');
                  setFilterSectionId('');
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
          )}
          {(kind === 'sections' || kind === 'content-types') && (
            <label>
              {t('المادة')}
              <select
                value={filterCourseId}
                onChange={(event) => {
                  setFilterCourseId(event.target.value);
                  setFilterSectionId('');
                }}
              >
                <option value="">{t('كل المواد')}</option>
                {visibleCourses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.nameAr}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === 'content-types' && (
            <label>
              {t('القسم')}
              <select
                value={filterSectionId}
                onChange={(event) => setFilterSectionId(event.target.value)}
              >
                <option value="">{t('كل الأقسام')}</option>
                {visibleSections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.nameAr}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      )}
      <section className="workspace-grid">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('الاسم')}</th>
                <th>{t('الاسم بالإنجليزية')}</th>
                <th>{t('الترتيب')}</th>
                <th>{t('الحالة')}</th>
                {kind === 'courses' && <th>{t('مسار الأقسام')}</th>}
                <th>
                  <span className="sr-only">{t('الإجراءات')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredItems
                .filter((item) => item.isActive)
                .map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.nameAr}</strong>
                    </td>
                    <td>{item.nameEn}</td>
                    <td>{item.displayOrder}</td>
                    <td>
                      <span className="badge" data-state={item.isActive ? 'active' : 'inactive'}>
                        {item.isActive ? t('نشط') : t('مؤرشف')}
                      </span>
                    </td>
                    {kind === 'courses' && (
                      <td>{item.hasSections ? t('مع أقسام') : t('بدون أقسام')}</td>
                    )}
                    <td>
                      <div className="row-actions action-cluster">
                        <button
                          className="icon-button"
                          title={t('تعديل')}
                          aria-label={t('تعديل')}
                          onClick={() => setEditing(item)}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          className="icon-button archive"
                          title={t('أرشفة')}
                          aria-label={t('أرشفة')}
                          onClick={() => void archive(item.id)}
                          disabled={!item.isActive}
                        >
                          <Archive size={17} />
                        </button>
                        <button
                          className="icon-button danger"
                          title={item.isActive ? t('أرشف العنصر أولًا') : t('حذف نهائي')}
                          aria-label={t('حذف نهائي')}
                          onClick={() => void remove(item.id)}
                          disabled={item.isActive}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {!filteredItems.some((item) => item.isActive) && (
            <div className="empty-state">{t('لا توجد عناصر نشطة حتى الآن.')}</div>
          )}
          {filteredItems.some((item) => !item.isActive) && (
            <details className="archive-drawer">
              <summary>
                <Archive size={17} /> {t('المؤرشفة')}{' '}
                <span>{filteredItems.filter((item) => !item.isActive).length}</span>
              </summary>
              <div className="archive-list">
                {filteredItems
                  .filter((item) => !item.isActive)
                  .map((item) => (
                    <div className="archive-item" key={item.id}>
                      <div>
                        <strong>{item.nameAr}</strong>
                        <small>{item.nameEn}</small>
                      </div>
                      <div className="row-actions">
                        <button
                          className="icon-button success"
                          title={t('استعادة')}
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
        </div>
        {editing && (
          <form className="editor-panel form edit-panel" onSubmit={saveEdit}>
            <div className="section-title">
              <Pencil size={18} />
              <h2>
                {t('تعديل')} {t(labels[kind].singular)}
              </h2>
              <button
                className="icon-button dismiss"
                type="button"
                title={t('إلغاء')}
                onClick={() => setEditing(null)}
              >
                <X size={17} />
              </button>
            </div>
            <label>
              {t('الاسم بالعربية')}
              <input name="nameAr" defaultValue={editing.nameAr} required />
            </label>
            <label>
              {t('الاسم بالإنجليزية')}
              <input name="nameEn" defaultValue={editing.nameEn} dir="ltr" required />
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
            {kind === 'courses' && (
              <label className="checkbox-label">
                <input
                  name="hasSections"
                  type="checkbox"
                  defaultChecked={editing.hasSections ?? true}
                />
                {t('المادة تحتوي على أقسام')}
              </label>
            )}
            <div className="form-actions">
              <button className="primary" type="submit">
                <Save size={17} /> {t('حفظ التعديلات')}
              </button>
              <button type="button" onClick={() => setEditing(null)}>
                {t('إلغاء')}
              </button>
            </div>
          </form>
        )}
        <form className="editor-panel form" onSubmit={submit}>
          <div className="section-title">
            <Plus size={18} />
            <h2>
              {t('إضافة')} {t(labels[kind].singular)}
            </h2>
          </div>
          {kind === 'courses' && (
            <label>
              {t('السنة الدراسية')}
              <select
                value={selectedYearId}
                onChange={(event) => setSelectedYearId(event.target.value)}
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
          )}
          {kind === 'content-types' && (
            <>
              <label>
                {t('المادة')}
                <select
                  value={selectedContentCourseId}
                  onChange={(event) => setSelectedContentCourseId(event.target.value)}
                  required
                >
                  <option value="">{t('اختر المادة')}</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.nameAr}
                    </option>
                  ))}
                </select>
              </label>
              {selectedContentCourse?.hasSections === false ? (
                <input type="hidden" name="sectionId" value={selectedContentCourseSectionId} />
              ) : (
                <label>
                  {t('القسم')}
                  <select name="sectionId" required disabled={!selectedContentCourseId}>
                    <option value="">
                      {selectedContentCourseId ? t('اختر القسم') : t('اختر المادة أولًا')}
                    </option>
                    {selectedContentCourseSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.nameAr}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          {kind !== 'years' && kind !== 'content-types' && (
            <label>
              {kind === 'courses'
                ? t('الفصل الدراسي')
                : kind === 'sections'
                  ? t('المادة')
                  : t('السنة الدراسية')}
              <select name={parentKey} required disabled={kind === 'courses' && !selectedYearId}>
                <option value="">
                  {kind === 'courses' && !selectedYearId ? t('اختر السنة أولًا') : t('اختر')}
                </option>
                {visibleParents.map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.nameAr}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === 'years' && (
            <label>
              {t('رقم السنة')}
              <input name="number" type="number" min="1" required />
            </label>
          )}
          <label>
            {t('الاسم بالعربية')}
            <input name="nameAr" required />
          </label>
          <label>
            {t('الاسم بالإنجليزية')}
            <input name="nameEn" dir="ltr" required />
          </label>
          <label>
            {t('ترتيب العرض')}
            <input name="displayOrder" type="number" min="0" required />
          </label>
          {kind === 'courses' && (
            <label className="checkbox-label">
              <input name="hasSections" type="checkbox" defaultChecked />
              {t('المادة تحتوي على أقسام')}
            </label>
          )}
          {message && (
            <p className="form-message" role="status">
              {message}
            </p>
          )}
          <button className="primary" type="submit" disabled={creating}>
            <Plus size={17} />
            {creating ? t('جارٍ الحفظ...') : t('حفظ')}
          </button>
        </form>
      </section>
    </main>
  );
}
