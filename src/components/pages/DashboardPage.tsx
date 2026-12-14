import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Megaphone,
  Users,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import {
  calculateAttendanceSummary,
  calculateStudentAverage,
  getTodayAndNextSession,
} from '../../utils/eduLogic';
import { SimpleBarChart } from '../ui/Primitives';

export function DashboardPage() {
  const { t, lang, meta, formatDate, formatNumber, formatPercent } = useI18n();
  const { currentUser, scopedState, setActivePage } = useApp();

  const role = currentUser?.role ?? 'director';
  const ArrowIcon = meta.dir === 'rtl' ? ArrowLeft : ArrowRight;

  const attendanceSummary = useMemo(
    () => calculateAttendanceSummary(scopedState.attendance),
    [scopedState.attendance]
  );

  // Use Friday (index 5) or Sunday (0) matching demo date 2026-12-04 (Friday)
  const { todaySessions, nextSession } = useMemo(
    () => getTodayAndNextSession(scopedState.sessions, 5, '08:15'),
    [scopedState.sessions]
  );

  const subjectMap = useMemo(
    () => new Map(scopedState.subjects.map((s) => [s.id, s])),
    [scopedState.subjects]
  );
  const classMap = useMemo(
    () => new Map(scopedState.classrooms.map((c) => [c.id, c])),
    [scopedState.classrooms]
  );

  const openAssignments = scopedState.assignments.filter((a) => a.status !== 'completed');
  const openTasks = scopedState.tasks.filter((tk) => tk.status !== 'done');

  const classAttendanceData = useMemo(() => {
    return scopedState.classrooms.map((cls) => {
      const clsRecs = scopedState.attendance.filter((a) => a.classId === cls.id);
      const summary = calculateAttendanceSummary(clsRecs);
      return { label: cls.name, value: summary.attendanceRate };
    });
  }, [scopedState.classrooms, scopedState.attendance]);

  const subjectAveragesData = useMemo(() => {
    return scopedState.subjects
      .map((sub) => {
        const subGrades = scopedState.grades.filter((g) => g.subjectId === sub.id);
        if (subGrades.length === 0) return null;
        const avg =
          subGrades.reduce((sum, g) => sum + (g.score / g.maxScore) * 20, 0) / subGrades.length;
        return {
          label: lang === 'ar' ? sub.name : sub.nameFr,
          value: Math.round(avg * 10) / 10,
        };
      })
      .filter((x): x is { label: string; value: number } => Boolean(x));
  }, [scopedState.subjects, scopedState.grades, lang]);

  const displayName =
    lang === 'ar' ? currentUser?.name ?? '' : currentUser?.nameFr || currentUser?.name || '';

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions Row */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-blue-800 dark:text-blue-400">
            {t.roles[role]} · {scopedState.institution.academicYear}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            {t.dashboard.welcome} {displayName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role !== 'parent' && (
            <button
              type="button"
              onClick={() => setActivePage('attendance')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>{t.dashboard.markAttendanceNow}</span>
            </button>
          )}
          {(role === 'director' || role === 'teacher') && (
            <button
              type="button"
              onClick={() => setActivePage('assignments')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{t.dashboard.newAssignment}</span>
            </button>
          )}
          {role !== 'parent' && (
            <button
              type="button"
              onClick={() => setActivePage('announcements')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>{t.dashboard.newAnnouncement}</span>
            </button>
          )}
          {role !== 'parent' && (
            <button
              type="button"
              onClick={() => setActivePage('reports')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{t.dashboard.openReports}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.dashboard.totalStudents}</span>
            <Users className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-950 dark:text-white">
            {formatNumber(scopedState.students.length, 0)}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatNumber(scopedState.classrooms.length, 0)} {t.students.tabClasses}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.dashboard.attendanceRate}</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatPercent(attendanceSummary.attendanceRate)}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.attendance.absent}: {formatNumber(attendanceSummary.absent, 0)} · {t.attendance.late}:{' '}
            {formatNumber(attendanceSummary.late, 0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.dashboard.activeAssignments}</span>
            <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-950 dark:text-white">
            {formatNumber(openAssignments.length, 0)}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.assignments.tabGrades}: {formatNumber(scopedState.grades.length, 0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{role === 'parent' ? t.dashboard.upcomingEvents : t.dashboard.pendingTasks}</span>
            <CheckSquare className="h-4 w-4 text-indigo-700 dark:text-indigo-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-950 dark:text-white">
            {formatNumber(role === 'parent' ? scopedState.events.length : openTasks.length, 0)}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.common.notifications}: {formatNumber(scopedState.notifications.filter((n) => !n.read).length, 0)}
          </p>
        </div>
      </div>

      {/* Parent Child Summary Panel */}
      {role === 'parent' && scopedState.students.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t.dashboard.childProgress}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {scopedState.students.map((child) => {
              const avg = calculateStudentAverage(scopedState.grades, child.id);
              const cls = classMap.get(child.classId);
              const att = calculateAttendanceSummary(
                scopedState.attendance.filter((a) => a.studentId === child.id)
              );
              return (
                <div
                  key={child.id}
                  className="flex items-center justify-between border-t border-slate-100 pt-3 sm:border sm:rounded-lg sm:p-4 dark:border-slate-800"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {lang === 'ar' ? child.fullName : child.fullNameFr}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {cls?.name} · {child.registrationNumber}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="font-mono-tabular text-lg font-bold text-blue-800 dark:text-blue-400">
                      {avg.averageOutOf20 !== null ? `${formatNumber(avg.averageOutOf20, 2)}/20` : '—'}
                    </div>
                    <div className="text-xs text-emerald-700 dark:text-emerald-400">
                      {t.attendance.rate}: {formatPercent(att.attendanceRate)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main 2-column content grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left / Primary: Today's Schedule + Next Class & Charts */}
        <div className="space-y-6 lg:col-span-7">
          {/* Today's Schedule */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-800 dark:text-blue-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.dashboard.todaySchedule}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('timetable')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:underline dark:text-blue-400 cursor-pointer"
              >
                <span>{t.common.viewAll}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            {nextSession && (
              <div className="mt-4 rounded-lg bg-blue-50/70 p-4 dark:bg-blue-950/40">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-300">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{t.dashboard.nextSession}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-base font-bold text-slate-950 dark:text-white">
                    {lang === 'ar'
                      ? subjectMap.get(nextSession.subjectId)?.name
                      : subjectMap.get(nextSession.subjectId)?.nameFr}
                  </div>
                  <div dir="ltr" className="font-mono-tabular text-sm font-bold text-blue-900 dark:text-blue-300">
                    {nextSession.startTime} – {nextSession.endTime}
                  </div>
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {classMap.get(nextSession.classId)?.name} · {nextSession.room}
                  {nextSession.topic ? ` · ${nextSession.topic}` : ''}
                </div>
              </div>
            )}

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {todaySessions.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">{t.dashboard.noUpcomingSession}</p>
              ) : (
                todaySessions.map((ses) => {
                  const sub = subjectMap.get(ses.subjectId);
                  const cls = classMap.get(ses.classId);
                  return (
                    <div
                      key={ses.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {lang === 'ar' ? sub?.name : sub?.nameFr}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {cls?.name} · {ses.room}
                        </div>
                      </div>
                      <span dir="ltr" className="font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {ses.startTime} – {ses.endTime}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Charts Section */}
          <section className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.dashboard.weeklyAttendanceChart}
              </h2>
              <div className="mt-4">
                <SimpleBarChart
                  data={classAttendanceData}
                  maxValue={100}
                  unit="%"
                  colorClass="bg-emerald-600 dark:bg-emerald-500"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.dashboard.subjectAveragesChart}
              </h2>
              <div className="mt-4">
                <SimpleBarChart
                  data={subjectAveragesData}
                  maxValue={20}
                  unit="/20"
                  colorClass="bg-blue-800 dark:bg-blue-500"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right / Secondary: Tasks, Upcoming Events, Recent Announcements */}
        <div className="space-y-6 lg:col-span-5">
          {/* Today's Tasks (hidden for parent) */}
          {role !== 'parent' && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.dashboard.todayTasks}
                </h2>
                <button
                  type="button"
                  onClick={() => setActivePage('tasks')}
                  className="text-xs font-semibold text-blue-800 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  {t.common.viewAll}
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {openTasks.slice(0, 4).map((task) => (
                  <div key={task.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {task.title}
                      </span>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          task.priority === 'high'
                            ? 'text-red-600 dark:text-red-400'
                            : task.priority === 'medium'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {task.priority === 'high'
                          ? t.tasks.priorityHigh
                          : task.priority === 'medium'
                            ? t.tasks.priorityMedium
                            : t.tasks.priorityLow}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {task.assigneeName} · {formatDate(task.dueDate)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Upcoming Events */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-blue-800 dark:text-blue-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.dashboard.upcomingEvents}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('calendar')}
                className="text-xs font-semibold text-blue-800 hover:underline dark:text-blue-400 cursor-pointer"
              >
                {t.common.viewAll}
              </button>
            </div>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {scopedState.events.slice(0, 3).map((evt) => (
                <div key={evt.id} className="py-3">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {evt.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(evt.date)} · {evt.startTime} · {evt.location}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Recent Announcements */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {t.dashboard.recentAnnouncements}
              </h2>
              <button
                type="button"
                onClick={() => setActivePage('announcements')}
                className="text-xs font-semibold text-blue-800 hover:underline dark:text-blue-400 cursor-pointer"
              >
                {t.common.viewAll}
              </button>
            </div>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {scopedState.announcements.slice(0, 3).map((ann) => (
                <div key={ann.id} className="py-3">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {ann.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {ann.body}
                  </p>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {ann.authorName} · {formatDate(ann.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
