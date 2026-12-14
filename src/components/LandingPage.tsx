import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FolderOpen,
  Kanban,
  Megaphone,
  Moon,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useApp } from '../context/AppContext';
import { LanguageSwitcher } from './ui/Primitives';
import { HERO_CAMPUS_IMAGE } from '../data/seedData';
import type { UserRole } from '../types/edu';

export function LandingPage() {
  const { t, meta } = useI18n();
  const { setViewMode, submitDemoRequest, theme, toggleTheme, pushToast } = useApp();

  const [instName, setInstName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [studentCount, setStudentCount] = useState('');
  const [reqRole, setReqRole] = useState<UserRole>('director');
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const ArrowIcon = meta.dir === 'rtl' ? ArrowLeft : ArrowRight;

  const modules = [
    { icon: Calendar, title: t.nav.timetable, desc: t.timetable.subtitle },
    { icon: Users, title: t.nav.students, desc: t.students.subtitle },
    { icon: ClipboardCheck, title: t.nav.attendance, desc: t.attendance.subtitle },
    { icon: BookOpen, title: t.nav.assignments, desc: t.assignments.subtitle },
    { icon: Kanban, title: t.nav.tasks, desc: t.tasks.subtitle },
    { icon: Megaphone, title: t.nav.announcements, desc: t.announcements.subtitle },
    { icon: FolderOpen, title: t.nav.files, desc: t.files.subtitle },
    { icon: BarChart3, title: t.nav.reports, desc: t.reports.subtitle },
  ];

  const roleCards: { role: UserRole; title: string; emailHint: string; desc: string }[] = [
    {
      role: 'director',
      title: t.roles.director,
      emailHint: 'directeur@lycee-ennour.edu',
      desc: t.roles.directorDesc,
    },
    {
      role: 'teacher',
      title: t.roles.teacher,
      emailHint: 'a.mansouri@lycee-ennour.edu',
      desc: t.roles.teacherDesc,
    },
    {
      role: 'admin',
      title: t.roles.admin,
      emailHint: 'secretariat@lycee-ennour.edu',
      desc: t.roles.adminDesc,
    },
    {
      role: 'parent',
      title: t.roles.parent,
      emailHint: 't.haddad@famille.edu',
      desc: t.roles.parentDesc,
    },
  ];

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instName.trim() || !contactName.trim() || !email.includes('@')) {
      setFormError(t.common.errorRequired);
      return;
    }
    setFormError('');
    submitDemoRequest({
      institutionName: instName.trim(),
      contactName: contactName.trim(),
      email: email.trim(),
      role: reqRole,
      studentCount: studentCount.trim() || '300',
    });
    setSubmitted(true);
    pushToast(t.landing.requestSuccess, 'success');
    setInstName('');
    setContactName('');
    setEmail('');
    setStudentCount('');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            className="text-lg font-extrabold tracking-tight text-blue-950 dark:text-white whitespace-nowrap shrink-0"
          >
            {t.brand.name}
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0">
              {t.landing.navFeatures}
            </a>
            <a href="#roles" className="hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0">
              {t.landing.navRoles}
            </a>
            <a href="#request" className="hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0">
              {t.landing.navRequest}
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block">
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
            <button
              type="button"
              onClick={() => setViewMode('login')}
              className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.landing.ctaLogin}
            </button>
          </div>
        </div>
        <div className="flex justify-center border-t border-slate-100 py-2 sm:hidden dark:border-slate-800">
          <LanguageSwitcher compact />
        </div>
      </header>

      {/* Hero Split */}
      <main id="top">
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold text-blue-800 dark:text-blue-400">
                {t.brand.subtitle} · {t.brand.academicYear}
              </p>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-5xl dark:text-white">
                {t.landing.heroTitle}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                {t.landing.heroDesc}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('login')}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{t.landing.ctaTryDemo}</span>
                  <ArrowIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('login')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.landing.ctaLogin}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
                {!imgFailed ? (
                  <img
                    src={HERO_CAMPUS_IMAGE}
                    alt={t.brand.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-gradient-to-br from-blue-950 to-slate-900 p-8 text-white">
                    <span className="text-xl font-bold">{t.brand.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 3-column key institutional metrics strip */}
          <div className="mt-10 grid gap-4 border-y border-slate-200 py-6 sm:grid-cols-3 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {t.landing.statInstitutions}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-blue-800 dark:text-blue-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {t.landing.statAttendanceSpeed}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <BookOpen className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {t.landing.statLanguages}
              </span>
            </div>
          </div>
        </section>

        {/* Instant Role Explorer */}
        <section id="roles" className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl dark:text-white">
                {t.landing.rolesTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {t.landing.rolesSubtitle}
              </p>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {roleCards.map((item) => (
                <div
                  key={item.role}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-5 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p
                      dir="ltr"
                      className="mt-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 text-start"
                    >
                      {item.emailHint}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('login')}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-blue-900/20 bg-white px-4 py-2 text-xs font-bold text-blue-900 hover:bg-blue-900 hover:text-white dark:border-blue-500/30 dark:bg-slate-800 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span>
                      {t.landing.enterAsRole} {item.title}
                    </span>
                    <ArrowIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Core Modules Grid */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl dark:text-white">
              {t.landing.featuresTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {t.landing.featuresSubtitle}
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <Icon className="h-5 w-5 text-blue-800 dark:text-blue-400" />
                  <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                    {mod.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {mod.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Request Trial Form */}
        <section id="request" className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="text-2xl font-bold text-slate-950 dark:text-white">
              {t.landing.requestTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {t.landing.requestSubtitle}
            </p>

            {submitted ? (
              <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-medium text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
                {t.landing.requestSuccess}
              </div>
            ) : (
              <form
                onSubmit={handleRequestSubmit}
                className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-6 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.landing.institutionPlaceholder}
                  </label>
                  <input
                    type="text"
                    value={instName}
                    onChange={(e) => setInstName(e.target.value)}
                    placeholder={t.landing.institutionPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.landing.contactPlaceholder}
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={t.landing.contactPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.landing.emailPlaceholder}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="direction@ecole.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.landing.studentCountPlaceholder}
                  </label>
                  <input
                    type="text"
                    value={studentCount}
                    onChange={(e) => setStudentCount(e.target.value)}
                    placeholder="450"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.landing.navRoles}
                  </label>
                  <select
                    value={reqRole}
                    onChange={(e) => setReqRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="director">{t.roles.director}</option>
                    <option value="teacher">{t.roles.teacher}</option>
                    <option value="admin">{t.roles.admin}</option>
                    <option value="parent">{t.roles.parent}</option>
                  </select>
                </div>

                {formError && (
                  <p className="sm:col-span-2 text-xs font-semibold text-red-600 dark:text-red-400">
                    {formError}
                  </p>
                )}

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer"
                  >
                    {t.landing.submitRequest}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-8 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <span>
            {t.brand.name} · {t.brand.subtitle}
          </span>
          <span>© 2026 Edu Organize</span>
        </div>
      </footer>
    </div>
  );
}
