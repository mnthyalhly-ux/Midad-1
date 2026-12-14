import React, { useMemo, useState } from 'react';
import { AlertTriangle, Clock, Image as ImageIcon, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { detectSessionConflicts, getTodayAndNextSession, timeToMinutes } from '../../utils/eduLogic';
import { exportTimetableImage, triggerPrintPdf } from '../../utils/exportHelpers';
import { EmptyState, Modal, PageHeader } from '../ui/Primitives';
import type { DayOfWeek, SessionSlot } from '../../types/edu';

export function TimetablePage() {
  const { t, lang, meta } = useI18n();
  const { currentUser, scopedState, fullState, addSession, updateSession, deleteSession, pushToast } =
    useApp();

  const canEdit = currentUser?.role === 'director' || currentUser?.role === 'teacher' || currentUser?.role === 'admin';

  const [classFilter, setClassFilter] = useState<string>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [day, setDay] = useState<DayOfWeek>(0);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('09:30');
  const [classId, setClassId] = useState(scopedState.classrooms[0]?.id ?? '');
  const [subjectId, setSubjectId] = useState(scopedState.subjects[0]?.id ?? '');
  const [teacherId, setTeacherId] = useState(
    fullState.users.find((u) => u.role === 'teacher')?.id ?? ''
  );
  const [room, setRoom] = useState('قاعة 101');
  const [topic, setTopic] = useState('');
  const [formError, setFormError] = useState('');

  const teachers = useMemo(
    () => fullState.users.filter((u) => u.role === 'teacher'),
    [fullState.users]
  );

  const subjectMap = useMemo(
    () => new Map(fullState.subjects.map((s) => [s.id, s])),
    [fullState.subjects]
  );
  const classMap = useMemo(
    () => new Map(fullState.classrooms.map((c) => [c.id, c])),
    [fullState.classrooms]
  );
  const teacherMap = useMemo(
    () => new Map(fullState.users.map((u) => [u.id, u])),
    [fullState.users]
  );

  const filteredSessions = useMemo(() => {
    return scopedState.sessions.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (teacherFilter !== 'all' && s.teacherId !== teacherFilter) return false;
      return true;
    });
  }, [scopedState.sessions, classFilter, teacherFilter]);

  const { todaySessions, nextSession } = useMemo(
    () => getTodayAndNextSession(filteredSessions, 5, '08:15'),
    [filteredSessions]
  );

  const liveConflicts = useMemo(() => {
    if (!modalOpen || !classId || !teacherId || !room.trim()) return [];
    return detectSessionConflicts(
      {
        id: editingId ?? undefined,
        day,
        startTime,
        endTime,
        classId,
        subjectId,
        teacherId,
        room: room.trim(),
        topic,
      },
      fullState.sessions
    );
  }, [modalOpen, editingId, day, startTime, endTime, classId, subjectId, teacherId, room, topic, fullState.sessions]);

  const openCreateModal = () => {
    setEditingId(null);
    setDay(0);
    setStartTime('10:00');
    setEndTime('11:30');
    setClassId(scopedState.classrooms[0]?.id ?? '');
    setSubjectId(scopedState.subjects[0]?.id ?? '');
    setTeacherId(
      currentUser?.role === 'teacher' ? currentUser.id : teachers[0]?.id ?? ''
    );
    setRoom('قاعة 101');
    setTopic('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (slot: SessionSlot) => {
    setEditingId(slot.id);
    setDay(slot.day);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setClassId(slot.classId);
    setSubjectId(slot.subjectId);
    setTeacherId(slot.teacherId);
    setRoom(slot.room);
    setTopic(slot.topic ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId || !subjectId || !teacherId || !room.trim()) {
      setFormError(t.common.errorRequired);
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setFormError(t.common.errorRequired);
      return;
    }
    if (liveConflicts.length > 0) {
      setFormError(t.timetable.conflictWarning);
      return;
    }

    const payload = {
      day,
      startTime,
      endTime,
      classId,
      subjectId,
      teacherId,
      room: room.trim(),
      topic: topic.trim() || undefined,
    };

    if (editingId) {
      updateSession({ ...payload, id: editingId });
    } else {
      addSession(payload);
    }
    setModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const handleExportImage = () => {
    const rows = filteredSessions.map((s) => ({
      dayIndex: s.day,
      time: `${s.startTime}-${s.endTime}`,
      subject:
        lang === 'ar'
          ? subjectMap.get(s.subjectId)?.name ?? ''
          : subjectMap.get(s.subjectId)?.nameFr ?? '',
      classroom: classMap.get(s.classId)?.name ?? '',
      room: s.room,
    }));
    exportTimetableImage(
      `${t.brand.name} — ${t.timetable.title}`,
      t.timetable.days,
      rows,
      meta.dir === 'rtl'
    );
    pushToast(t.common.exportImage, 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.timetable.title}
        subtitle={t.timetable.subtitle}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportImage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{t.common.exportImage}</span>
            </button>
            <button
              type="button"
              onClick={triggerPrintPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t.common.exportPdf}</span>
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.timetable.addSession}</span>
              </button>
            )}
          </>
        }
      />

      {/* Today & Next Session Summary Bar */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-800 dark:text-blue-400">
            <Clock className="h-3.5 w-3.5" />
            <span>{t.timetable.nextClassLabel}</span>
          </div>
          {nextSession ? (
            <div className="mt-2">
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'ar'
                  ? subjectMap.get(nextSession.subjectId)?.name
                  : subjectMap.get(nextSession.subjectId)?.nameFr}{' '}
                <span dir="ltr" className="inline-block font-mono-tabular text-sm text-blue-800 dark:text-blue-400">
                  ({nextSession.startTime} – {nextSession.endTime})
                </span>
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {classMap.get(nextSession.classId)?.name} · {nextSession.room}
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">{t.dashboard.noUpcomingSession}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex-1 min-w-[150px]">
            <label
              htmlFor="tt-class-filter"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              {t.timetable.filterByClass}
            </label>
            <select
              id="tt-class-filter"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="all">{t.common.all}</option>
              {scopedState.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[150px]">
            <label
              htmlFor="tt-teacher-filter"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              {t.timetable.filterByTeacher}
            </label>
            <select
              id="tt-teacher-filter"
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="all">{t.common.all}</option>
              {teachers.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {lang === 'ar' ? tr.name : tr.nameFr}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Weekly Interactive Grid */}
      {filteredSessions.length === 0 ? (
        <EmptyState title={t.common.noData} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {t.timetable.days.map((dayName, dayIdx) => {
            const daySlots = filteredSessions
              .filter((s) => s.day === dayIdx)
              .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

            return (
              <div
                key={dayName}
                className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">{dayName}</h2>
                  <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                    {daySlots.length}
                  </span>
                </div>

                <div className="divide-y divide-slate-100 p-3 dark:divide-slate-800">
                  {daySlots.length === 0 ? (
                    <p className="py-5 text-center text-xs text-slate-400">{t.common.noData}</p>
                  ) : (
                    daySlots.map((slot) => {
                      const sub = subjectMap.get(slot.subjectId);
                      const cls = classMap.get(slot.classId);
                      const teacher = teacherMap.get(slot.teacherId);
                      return (
                        <div key={slot.id} className="py-3 first:pt-1 last:pb-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div dir="ltr" className="inline-block font-mono-tabular text-xs font-bold text-blue-800 dark:text-blue-400">
                                {slot.startTime} – {slot.endTime}
                              </div>
                              <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                                {lang === 'ar' ? sub?.name : sub?.nameFr}
                              </div>
                            </div>
                            {canEdit && (
                              <div className="no-print flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(slot)}
                                  aria-label={`${t.common.edit} ${sub?.name ?? ''}`}
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-800 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteSession(slot.id);
                                    pushToast(t.common.successDeleted, 'info');
                                  }}
                                  aria-label={`${t.common.delete} ${sub?.name ?? ''}`}
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                            {cls?.name} · {slot.room}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {lang === 'ar' ? teacher?.name : teacher?.nameFr}
                            {slot.topic ? ` · ${slot.topic}` : ''}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Today count footnote */}
      <div className="text-xs text-slate-500 dark:text-slate-400">
        {t.timetable.todayLabel}: <span className="font-mono-tabular font-semibold">{todaySessions.length}</span>
      </div>

      {/* Add / Edit Session Modal with Real-time Conflict Detection */}
      <Modal
        open={modalOpen}
        title={editingId ? t.timetable.editSession : t.timetable.addSession}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.timetable.day}
              </label>
              <select
                value={day}
                onChange={(e) => setDay(Number(e.target.value) as DayOfWeek)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {t.timetable.days.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.timetable.startTime}
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.timetable.endTime}
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.timetable.classroom}
              </label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {scopedState.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.timetable.subject}
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {fullState.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {lang === 'ar' ? sub.name : sub.nameFr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.timetable.teacher}
              </label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {teachers.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {lang === 'ar' ? tr.name : tr.nameFr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.timetable.room}
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="قاعة 101"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.timetable.topic}
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {/* Real-time Conflict Alert */}
          {liveConflicts.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{t.timetable.conflictWarning}</span>
              </div>
              <ul className="mt-1.5 list-disc ps-5 space-y-0.5">
                {liveConflicts.map((c, idx) => (
                  <li key={`${c.conflictingSessionId}-${idx}`}>
                    {c.reason === 'teacher'
                      ? t.timetable.conflictTeacher
                      : c.reason === 'room'
                        ? t.timetable.conflictRoom
                        : t.timetable.conflictClass}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {formError && liveConflicts.length === 0 && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">{formError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={liveConflicts.length > 0}
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
