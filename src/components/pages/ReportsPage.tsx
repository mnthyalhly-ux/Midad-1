import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { calculateAttendanceSummary, calculateStudentAverage } from '../../utils/eduLogic';
import { downloadCsvFile, triggerPrintPdf } from '../../utils/exportHelpers';
import { PageHeader, SimpleBarChart } from '../ui/Primitives';

export function ReportsPage() {
  const { t, lang, formatNumber, formatPercent } = useI18n();
  const { scopedState, fullState, pushToast } = useApp();

  const [tab, setTab] = useState<'attendance' | 'grades' | 'assignments' | 'tasks'>('attendance');

  const classMap = useMemo(
    () => new Map(fullState.classrooms.map((c) => [c.id, c])),
    [fullState.classrooms]
  );

  const attendanceByClass = useMemo(() => {
    return scopedState.classrooms.map((cls) => {
      const recs = scopedState.attendance.filter((a) => a.classId === cls.id);
      const summary = calculateAttendanceSummary(recs);
      return {
        classroom: cls,
        summary,
      };
    });
  }, [scopedState.classrooms, scopedState.attendance]);

  const studentGradesReport = useMemo(() => {
    return scopedState.students.map((stu) => {
      const avg = calculateStudentAverage(scopedState.grades, stu.id);
      const att = calculateAttendanceSummary(
        scopedState.attendance.filter((a) => a.studentId === stu.id)
      );
      return {
        student: stu,
        average: avg.averageOutOf20,
        gradeCount: avg.count,
        attendanceRate: att.attendanceRate,
        absences: att.absent,
      };
    });
  }, [scopedState.students, scopedState.grades, scopedState.attendance]);

  const assignmentStats = useMemo(() => {
    const completed = scopedState.assignments.filter((a) => a.status === 'completed').length;
    const overdue = scopedState.assignments.filter((a) => a.status === 'overdue').length;
    const open = scopedState.assignments.filter((a) => a.status === 'open').length;
    const total = scopedState.assignments.length || 1;
    return {
      completed,
      overdue,
      open,
      completionRate: Math.round((completed / total) * 100),
    };
  }, [scopedState.assignments]);

  const taskStatsByAssignee = useMemo(() => {
    const map = new Map<string, { name: string; done: number; total: number }>();
    for (const tk of scopedState.tasks) {
      const curr = map.get(tk.assigneeName) ?? { name: tk.assigneeName, done: 0, total: 0 };
      curr.total += 1;
      if (tk.status === 'done') curr.done += 1;
      map.set(tk.assigneeName, curr);
    }
    return Array.from(map.values());
  }, [scopedState.tasks]);

  const handleExportCsv = () => {
    if (tab === 'attendance') {
      downloadCsvFile(
        'edu-organize-attendance-report.csv',
        [
          t.students.classroom,
          t.attendance.present,
          t.attendance.absent,
          t.attendance.late,
          t.attendance.rate,
        ],
        attendanceByClass.map((row) => [
          row.classroom.name,
          row.summary.present,
          row.summary.absent,
          row.summary.late,
          `${row.summary.attendanceRate}%`,
        ])
      );
    } else if (tab === 'grades') {
      downloadCsvFile(
        'edu-organize-grades-report.csv',
        [t.students.fullName, t.students.classroom, t.assignments.average, t.attendance.rate],
        studentGradesReport.map((row) => [
          lang === 'ar' ? row.student.fullName : row.student.fullNameFr,
          classMap.get(row.student.classId)?.name ?? '',
          row.average ?? '—',
          `${row.attendanceRate}%`,
        ])
      );
    } else if (tab === 'assignments') {
      downloadCsvFile(
        'edu-organize-assignments-report.csv',
        [t.assignments.assignmentTitle, t.assignments.dueDate, t.common.status],
        scopedState.assignments.map((a) => [a.title, a.dueDate, a.status])
      );
    } else {
      downloadCsvFile(
        'edu-organize-tasks-report.csv',
        [t.tasks.assignee, t.reports.completed, t.common.all],
        taskStatsByAssignee.map((row) => [row.name, row.done, row.total])
      );
    }
    pushToast(t.reports.exportExcelCsv, 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.reports.title}
        subtitle={t.reports.subtitle}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.reports.exportExcelCsv}</span>
            </button>
            <button
              type="button"
              onClick={triggerPrintPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t.reports.printPdf}</span>
            </button>
          </>
        }
      />

      {/* Tabs */}
      <div className="no-print inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: 'attendance', label: t.reports.tabAttendance },
            { id: 'grades', label: t.reports.tabGrades },
            { id: 'assignments', label: t.reports.tabAssignments },
            { id: 'tasks', label: t.reports.tabTasks },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Attendance Report */}
      {tab === 'attendance' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.reports.classComparison}
            </h2>
            <div className="mt-4">
              <SimpleBarChart
                data={attendanceByClass.map((row) => ({
                  label: row.classroom.name,
                  value: row.summary.attendanceRate,
                }))}
                maxValue={100}
                unit="%"
                colorClass="bg-emerald-600 dark:bg-emerald-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 text-start">{t.students.classroom}</th>
                  <th className="px-4 py-3 text-end">{t.attendance.present}</th>
                  <th className="px-4 py-3 text-end">{t.attendance.absent}</th>
                  <th className="px-4 py-3 text-end">{t.attendance.late}</th>
                  <th className="px-4 py-3 text-end">{t.attendance.rate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attendanceByClass.map(({ classroom, summary }) => (
                  <tr key={classroom.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {classroom.name}
                    </td>
                    <td className="px-4 py-3 text-end font-mono-tabular">
                      {formatNumber(summary.present, 0)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono-tabular text-red-600 dark:text-red-400">
                      {formatNumber(summary.absent, 0)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono-tabular text-amber-600 dark:text-amber-400">
                      {formatNumber(summary.late, 0)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                      {formatPercent(summary.attendanceRate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Grades Report */}
      {tab === 'grades' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.reports.studentPerformance}
            </h2>
            <div className="mt-4">
              <SimpleBarChart
                data={studentGradesReport
                  .filter((r) => r.average !== null)
                  .map((r) => ({
                    label: lang === 'ar' ? r.student.fullName : r.student.fullNameFr,
                    value: r.average ?? 0,
                  }))}
                maxValue={20}
                unit="/20"
                colorClass="bg-blue-800 dark:bg-blue-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 text-start">{t.assignments.student}</th>
                  <th className="px-4 py-3 text-start">{t.students.classroom}</th>
                  <th className="px-4 py-3 text-end">{t.assignments.average}</th>
                  <th className="px-4 py-3 text-end">{t.attendance.absent}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {studentGradesReport.map((row) => (
                  <tr key={row.student.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {lang === 'ar' ? row.student.fullName : row.student.fullNameFr}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {classMap.get(row.student.classId)?.name}
                    </td>
                    <td className="px-4 py-3 text-end font-mono-tabular font-bold text-blue-800 dark:text-blue-400">
                      {row.average !== null ? `${formatNumber(row.average, 2)}/20` : '—'}
                    </td>
                    <td className="px-4 py-3 text-end font-mono-tabular text-slate-600 dark:text-slate-400">
                      {formatNumber(row.absences, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assignments Report */}
      {tab === 'assignments' && (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-500">{t.reports.completionRate}</div>
            <div className="mt-2 font-mono-tabular text-3xl font-bold text-blue-800 dark:text-blue-400">
              {formatPercent(assignmentStats.completionRate)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-500">{t.reports.completed}</div>
            <div className="mt-2 font-mono-tabular text-3xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatNumber(assignmentStats.completed, 0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-500">{t.reports.open}</div>
            <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-900 dark:text-white">
              {formatNumber(assignmentStats.open, 0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-500">{t.reports.overdue}</div>
            <div className="mt-2 font-mono-tabular text-3xl font-bold text-red-600 dark:text-red-400">
              {formatNumber(assignmentStats.overdue, 0)}
            </div>
          </div>
        </div>
      )}

      {/* Tasks Report */}
      {tab === 'tasks' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.reports.tabTasks}
          </h2>
          <div className="mt-4">
            <SimpleBarChart
              data={taskStatsByAssignee.map((row) => ({
                label: `${row.name} (${row.done}/${row.total})`,
                value: row.total > 0 ? Math.round((row.done / row.total) * 100) : 0,
              }))}
              maxValue={100}
              unit="%"
              colorClass="bg-blue-800 dark:bg-blue-500"
            />
          </div>
        </div>
      )}
    </div>
  );
}
