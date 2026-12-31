import {
  BarChart3,
  BookOpen,
  Boxes,
  CalendarRange,
  ClipboardList,
  FileWarning,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  ShieldCheck,
  Tags,
  UploadCloud,
  Users,
} from 'lucide-react';
import { getCurrentAdmin, hasPermission } from '../../src/lib/server-api';
import { LogoutButton } from '../../src/components/logout-button';
import { ActiveNavLink } from '../../src/components/active-nav-link';
import { DashboardShell } from '../../src/components/dashboard-shell';
import { getT } from '../../src/lib/i18n-server';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  const admin = await getCurrentAdmin();
  const nav = [
    {
      href: '/contributions',
      label: t('مساهمات المشرفين'),
      icon: BarChart3,
      show: admin.roleKeys.includes('super-admin'),
    },
    {
      href: '/bot-users',
      label: t('مستخدمو البوت'),
      icon: Users,
      show: admin.roleKeys.includes('super-admin'),
    },
    {
      href: '/dashboard',
      label: t('الرئيسية'),
      icon: LayoutDashboard,
      show: true,
    },
    {
      href: '/years',
      label: t('السنوات الدراسية'),
      icon: GraduationCap,
      show: hasPermission(admin, 'catalog.read'),
    },
    {
      href: '/semesters',
      label: t('الفصول'),
      icon: CalendarRange,
      show: hasPermission(admin, 'catalog.read'),
    },
    {
      href: '/courses',
      label: t('المواد'),
      icon: BookOpen,
      show: hasPermission(admin, 'catalog.read'),
    },
    {
      href: '/sections',
      label: t('الأقسام'),
      icon: Boxes,
      show: hasPermission(admin, 'catalog.read'),
    },
    {
      href: '/content-types',
      label: t('أنواع المحتوى'),
      icon: Tags,
      show: hasPermission(admin, 'catalog.read'),
    },
    {
      href: '/content',
      label: t('المحتوى والملفات'),
      icon: ClipboardList,
      show: hasPermission(admin, 'content.read'),
    },
    {
      href: '/telegram-inbox',
      label: t('الملفات الواردة'),
      icon: Inbox,
      show:
        hasPermission(admin, 'content.read') &&
        (hasPermission(admin, 'content.create') || hasPermission(admin, 'content.update')),
    },
    {
      href: '/uploads',
      label: t('رفع الملفات'),
      icon: UploadCloud,
      show: hasPermission(admin, 'content.update'),
    },
    {
      href: '/admins',
      label: t('المشرفون'),
      icon: ShieldCheck,
      show: hasPermission(admin, 'admins.read'),
    },
    {
      href: '/bot-management',
      label: t('البوت والإعلانات'),
      icon: Megaphone,
      show: hasPermission(admin, 'bots.read'),
    },
    {
      href: '/reports',
      label: t('بلاغات الملفات'),
      icon: FileWarning,
      show: hasPermission(admin, 'broken-file-reports.read'),
    },
    {
      href: '/usage',
      label: t('تحليل الاستخدام'),
      icon: BarChart3,
      show: hasPermission(admin, 'content.usage-analytics.read'),
    },
    {
      href: '/audit',
      label: t('سجل العمليات'),
      icon: ScrollText,
      show: hasPermission(admin, 'audit.read'),
    },
  ];
  const groups = [
    { label: t('نظرة عامة'), paths: ['/dashboard', '/bot-users', '/usage'] },
    {
      label: t('المكتبة التعليمية'),
      paths: [
        '/years',
        '/semesters',
        '/courses',
        '/content-types',
        '/sections',
        '/content',
        '/telegram-inbox',
        '/uploads',
      ],
    },
    {
      label: t('الإدارة والمتابعة'),
      paths: ['/bot-management', '/reports', '/admins', '/contributions', '/audit'],
    },
  ];
  const visibleNav = nav.filter((item) => item.show);
  const navigation = groups.map((group) => {
    const items = visibleNav.filter((item) => group.paths.includes(item.href));
    return (
      items.length > 0 && (
        <div className="nav-group" key={group.label}>
          <p className="nav-group-label">{group.label}</p>
          {items.map(({ href, label, icon: Icon }) => (
            <ActiveNavLink key={href} href={href} title={label}>
              <Icon size={19} />
              <span>{label}</span>
            </ActiveNavLink>
          ))}
        </div>
      )
    );
  });
  return (
    <DashboardShell
      routes={visibleNav.map(({ href, label }) => ({ href, label }))}
      navigation={navigation}
      account={
        <div className="account">
          <span className="avatar">{admin.displayNameAr.slice(0, 1)}</span>
          <div>
            <strong>{admin.displayNameAr}</strong>
            <small>{admin.email}</small>
          </div>
          <LogoutButton />
        </div>
      }
    >
      {children}
    </DashboardShell>
  );
}
