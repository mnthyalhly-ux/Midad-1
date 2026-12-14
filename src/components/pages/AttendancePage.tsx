import React, { useMemo, useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, Mail } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { calculateAttendanceSummary } from '../../utils/eduLogic';
import { GmailAuthError, sendGmailMessage } from '../../services/gmailService';
import { ConfirmModal, EmptyState, PageHeader } from '../ui/Primitives';
import type { AttendanceStatus, Student } from '../../types/edu';

export function AttendancePage() {
  const { t, lang, formatNumber, formatPercent } = useI18n();
  const {
    currentUser,
    scopedState,
    fullState,
    setStudentAttendance,
    markClassAttendance,
    notifyParentAbsence,
    gmailAccessToken,
    connectGmail,
    clearGmailToken,
    pushToast,
  } = useApp();

  const canMark = currentUser?.role !== 'parent';
  const [selectedClassId, setSelectedClassId] = useState(
    scopedState.classrooms[0]?.id ?? ''
  );
  const [selectedDate, setSelectedDate] = useState('2026-12-04');
  const [pendingGmailStudent, setPendingGmailStudent] = useState<Student | null>(null);
  const [sendingGmail, setSendingGmail] = useState(false);

  const classStudents = useMemo(
    () => scopedState.students.filter((s) => !selectedClassId || s.classId === selectedClassId),
    [scopedState.students, selectedClassId]
  );

  const dayRecordMap = useMemo(() => {
    const map = new Map<string, { status: AttendanceStatus; note: string }>();
    for (const rec of scopedState.attendance) {
      if (rec.date === selectedDate) {
        map.set(rec.studentId, { status: rec.status, note: rec.note ?? '' });
      }
    }
    return map;
  }, [scopedState.attendance, selectedDate]);

  const classSummary = useMemo(() => {
    const classRecs = scopedState.attendance.filter(
      (a) => !selectedClassId || a.classId === selectedClassId
    );
    return calculateAttendanceSummary(classRecs, 3);
  }, [scopedState.attendance, selectedClassId]);

  const repeatedStudents = useMemo(
    () =>
      scopedState.students.filter((s) =>
        classSummary.repeatedAbsenceStudentIds.includes(s.id)
      ),
    [scopedState.students, classSummary.repeatedAbsenceStudentIds]
  );

  const statusButtons: { key: AttendanceStatus; label: string; activeClass: string }[] = [
    {
      key: 'present',
      label: t.attendance.present,
      activeClass: 'bg-emerald-700 text-white border-emerald-700',
    },
    {
      key: 'absent',
      label: t.attendance.absent,
      activeClass: 'bg-red-700 text-white border-red-700',
    },
    {
      key: 'late',
      label: t.attendance.late,
      activeClass: 'bg-amber-600 text-white border-amber-600',
    },
    {
      key: 'excused',
      label: t.attendance.excused,
      activeClass: 'bg-blue-800 text-white border-blue-800',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.attendance.title}
        subtitle={t.attendance.subtitle}
        actions={
          canMark && selectedClassId ? (
            <button
              type="button"
              onClick={() => {
                markClassAttendance(selectedClassId, selectedDate, 'present');
                pushToast(t.common.successSaved, 'success');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t.attendance.markAllPresent}</span>
            </button>
          ) : undefined
        }
      />

      {/* Repeated Absence Parent Alert Banner */}
      {repeatedStudents.length > 0 && canMark && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-amber-950 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{t.attendance.repeatedAbsenceAlert}</span>
          </div>
          <div className="mt-2.5 space-y-2">
            {repeatedStudents.map((stu) => (
              <div
                key={stu.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200"
              >
                <span>
                  <strong>{lang === 'ar' ? stu.fullName : stu.fullNameFr}</strong> ·{' '}
                  {stu.parentName} ({stu.parentPhone})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      notifyParentAbsence(stu);
                      pushToast(t.attendance.parentNotified, 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 cursor-pointer"
                  >
                    <BellRing className="h-3.5 w-3.5" />
                    <span>{t.attendance.notifyParentBtn}</span>
                  </button>
                  {stu.parentEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!gmailAccessToken) {
                          void connectGmail().then((res) => {
                            if (res.ok) {
                              setPendingGmailStudent(stu);
                            } else {
                              pushToast(res.error || t.gmail.connectFirstForGmail, 'info');
                            }
                          });
                        } else {
                          setPendingGmailStudent(stu);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700/40 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-600/50 dark:bg-slate-900 dark:text-amber-200 cursor-pointer"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>{t.gmail.sendViaGmail}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Controls + Weekly/Monthly Summary */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex-1 min-w-[160px]">
            <label
              htmlFor="att-class-select"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              {t.attendance.selectClass}
            </label>
            <select
              id="att-class-select"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
            >
              {scopedState.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[150px]">
            <label
              htmlFor="att-date-select"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              {t.attendance.selectDate}
            </label>
            <input
              id="att-date-select"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 lg:col-span-6">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-semibold text-slate-500">{t.attendance.rate}</div>
            <div className="mt-1 font-mono-tabular text-lg font-bold text-emerald-700 dark:text-emerald-400">
              {formatPercent(classSummary.attendanceRate)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-semibold text-slate-500">{t.attendance.present}</div>
            <div className="mt-1 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
              {formatNumber(classSummary.present, 0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-semibold text-slate-500">{t.attendance.absent}</div>
            <div className="mt-1 font-mono-tabular text-lg font-bold text-red-600 dark:text-red-400">
              {formatNumber(classSummary.absent, 0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-semibold text-slate-500">{t.attendance.late}</div>
            <div className="mt-1 font-mono-tabular text-lg font-bold text-amber-600 dark:text-amber-400">
              {formatNumber(classSummary.late, 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Roll-Call Table */}
      {classStudents.length === 0 ? (
        <EmptyState title={t.common.noData} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 text-start">{t.students.fullName}</th>
                <th className="px-4 py-3 text-start">{t.common.status}</th>
                <th className="px-4 py-3 text-start">{t.common.notes}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {classStudents.map((stu) => {
                const entry = dayRecordMap.get(stu.id);
                const currentStatus = entry?.status ?? 'present';
                const currentNote = entry?.note ?? '';

                return (
                  <tr key={stu.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {lang === 'ar' ? stu.fullName : stu.fullNameFr}
                      </div>
                      <div className="font-mono-tabular text-xs text-slate-500">
                        {stu.registrationNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label={stu.fullName}>
                        {statusButtons.map((btn) => {
                          const active = currentStatus === btn.key;
                          return (
                            <button
                              key={btn.key}
                              type="button"
                              disabled={!canMark}
                              onClick={() => {
                                setStudentAttendance(
                                  stu.id,
                                  stu.classId,
                                  selectedDate,
                                  btn.key,
                                  currentNote
                                );
                              }}
                              className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                                active
                                  ? btn.activeClass
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                              } ${canMark ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                            >
                              {btn.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        disabled={!canMark}
                        value={currentNote}
                        onChange={(e) =>
                          setStudentAttendance(
                            stu.id,
                            stu.classId,
                            selectedDate,
                            currentStatus,
                            e.target.value
                          )
                        }
                        placeholder={t.attendance.notePlaceholder}
                        aria-label={`${t.common.notes} ${stu.fullName}`}
                        className="w-full min-w-[180px] rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pendingGmailStudent && (
        <ConfirmModal
          open={Boolean(pendingGmailStudent)}
          title={t.gmail.confirmSendTitle}
          message={`${t.gmail.confirmSendDesc}\n${pendingGmailStudent.parentEmail}\n\n${t.gmail.subject}: ${t.gmail.parentEmailNoticeSubject} - ${
            lang === 'ar' ? pendingGmailStudent.fullName : pendingGmailStudent.fullNameFr
          }`}
          confirmLabel={sendingGmail ? t.common.loading : t.gmail.sendBtn}
          cancelLabel={t.common.cancel}
          tone="primary"
          onCancel={() => {
            if (!sendingGmail) setPendingGmailStudent(null);
          }}
          onConfirm={() => {
            if (!gmailAccessToken || !pendingGmailStudent) return;
            setSendingGmail(true);
            const stu = pendingGmailStudent;
            const studentDisplay = lang === 'ar' ? stu.fullName : stu.fullNameFr;
            const subject = `${t.gmail.parentEmailNoticeSubject}: ${studentDisplay}`;
            const body = `${fullState.institution.name}\n\n${stu.parentName},\n${t.attendance.repeatedAbsenceAlert}: ${studentDisplay} (${stu.registrationNumber}).`;
            void sendGmailMessage(gmailAccessToken, {
              to: stu.parentEmail,
              subject,
              body,
            })
              .then(() => {
                notifyParentAbsence(stu);
                setPendingGmailStudent(null);
                pushToast(t.gmail.sendSuccess, 'success');
              })
              .catch((err) => {
                setPendingGmailStudent(null);
                if (err instanceof GmailAuthError) {
                  clearGmailToken();
                  pushToast(t.gmail.sessionExpired, 'error');
                } else {
                  pushToast(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
                }
              })
              .finally(() => setSendingGmail(false));
          }}
        />
      )}
    </div>
  );
}
