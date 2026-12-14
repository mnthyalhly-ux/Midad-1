import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCheck,
  ClipboardCheck,
  Coins,
  CreditCard,
  FolderOpen,
  Kanban,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Receipt,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useApp } from '../context/AppContext';
import { LanguageSwitcher } from './ui/Primitives';
import type { PageId, UserRole } from '../types/edu';

interface NavItemConfig {
  id: PageId;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', icon: LayoutDashboard, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'timetable', icon: Calendar, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'students', icon: Users, roles: ['director', 'teacher', 'admin'] },
  { id: 'attendance', icon: ClipboardCheck, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'assignments', icon: BookOpen, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'calendar', icon: CalendarDays, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'tasks', icon: Kanban, roles: ['director', 'teacher', 'admin'] },
  { id: 'announcements', icon: Megaphone, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'files', icon: FolderOpen, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'reports', icon: BarChart3, roles: ['director', 'teacher', 'admin'] },
  { id: 'subscriptions', icon: CreditCard, roles: ['director', 'teacher', 'admin', 'parent'] },
  { id: 'commission', icon: Coins, roles: ['director', 'teacher', 'admin', 'parent'] },
  {
    id: 'withdrawals',
    icon: Receipt,
    roles: ['director', 'teacher', 'admin', 'parent'],
    adminOnly: true,
  },
  {
    id: 'adminDashboard',
    icon: ShieldCheck,
    roles: ['director', 'teacher', 'admin', 'parent'],
    adminOnly: true,
  },
  { id: 'settings', icon: Settings, roles: ['director'] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t, lang } = useI18n();
  const {
    currentUser,
    activePage,
    setActivePage,
    theme,
    toggleTheme,
    logout,
    scopedState,
    markAllNotificationsRead,
    toasts,
    dismissToast,
    isPlatformAdmin,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const role = currentUser?.role ?? 'parent';

  const visibleNav = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => item.roles.includes(role) && (!item.adminOnly || isPlatformAdmin)
      ),
    [isPlatformAdmin, role]
  );

  const unreadCount = useMemo(
    () => scopedState.notifications.filter((n) => !n.read).length,
    [scopedState.notifications]
  );

  const mobileBottomTabs = visibleNav.slice(0, 5);

  const displayInstitution =
    lang === 'ar' ? scopedState.institution.name : scopedState.institution.nameFr;
  const displayUserName =
    lang === 'ar' ? currentUser?.name ?? '' : currentUser?.nameFr || currentUser?.name || '';

  const handleNavClick = (page: PageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="text-base font-extrabold tracking-tight text-blue-950 dark:text-white truncate">
            {t.brand.name}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {displayInstitution}
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-900 text-white dark:bg-blue-600'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.nav[item.id]}</span>
              </button>
            );
          })}
        </nav>

        {/* Assigned role badge & logout footer */}
        <div className="border-t border-slate-200 p-3 space-y-2.5 dark:border-slate-800">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-950">
            <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.auth.roleLabel}
            </span>
            <span className="mt-0.5 block text-xs font-bold text-slate-800 dark:text-slate-200">
              {t.roles[role]}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.common.logout}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-800">
              <span className="text-sm font-extrabold text-blue-950 dark:text-white">
                {t.brand.name}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t.common.close}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border-b border-slate-100 p-3 dark:border-slate-800">
              <LanguageSwitcher compact />
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                      active
                        ? 'bg-blue-900 text-white dark:bg-blue-600'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t.nav[item.id]}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-3 space-y-2 dark:border-slate-800">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-950">
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {t.auth.roleLabel}
                </span>
                <span className="mt-0.5 block text-xs font-bold text-slate-800 dark:text-slate-200">
                  {t.roles[role]}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.common.logout}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-slate-500 sm:inline dark:text-slate-400 truncate">
                {displayInstitution}
              </span>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <span className="font-bold text-slate-900 dark:text-white truncate">
                {t.nav[activePage]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden xl:block">
              <LanguageSwitcher />
            </div>
            <div className="hidden md:block xl:hidden">
              <LanguageSwitcher compact />
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={t.common.notifications}
                aria-expanded={notifOpen}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 font-mono-tabular text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {t.common.notifications} ({unreadCount})
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:underline dark:text-blue-400 cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>{t.common.markAllRead}</span>
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {scopedState.notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        {t.common.noNotifications}
                      </p>
                    ) : (
                      scopedState.notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 text-xs ${
                            n.read
                              ? 'bg-white dark:bg-slate-900'
                              : 'bg-blue-50/50 dark:bg-blue-950/30'
                          }`}
                        >
                          <div className="font-bold text-slate-900 dark:text-white">{n.title}</div>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-400">{n.body}</p>
                          <div className="mt-1 font-mono-tabular text-[11px] text-slate-400">
                            {n.createdAt}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User identity */}
            <div className="hidden items-center gap-2.5 border-s border-slate-200 ps-3 sm:flex dark:border-slate-800">
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={displayUserName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-900 text-xs font-bold text-white">
                  {displayUserName.slice(0, 2)}
                </div>
              )}
              <div className="leading-tight">
                <div className="text-xs font-bold text-slate-900 dark:text-white max-w-[130px] truncate">
                  {displayUserName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.roles[role]}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-20 sm:px-6 lg:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="no-print fixed inset-x-0 bottom-0 z-20 flex h-14 items-center justify-around border-t border-slate-200 bg-white px-2 lg:hidden dark:border-slate-800 dark:bg-slate-900"
          aria-label="Mobile quick navigation"
        >
          {mobileBottomTabs.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold ${
                  active
                    ? 'text-blue-800 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate max-w-full px-1">{t.nav[item.id]}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Toast Stack */}
      <div
        className="no-print fixed bottom-16 end-4 z-50 flex flex-col gap-2 lg:bottom-4"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-xs font-semibold shadow-md ${
              toast.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200'
                : toast.tone === 'info'
                  ? 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label={t.common.close}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
