import React, { useMemo, useState } from 'react';
import { Bell, Calendar as CalendarIcon, MapPin, Plus, Trash2, Users } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { EmptyState, Modal, PageHeader } from '../ui/Primitives';
import type { CalendarEventType } from '../../types/edu';

export function CalendarPage() {
  const { t, meta, formatDate } = useI18n();
  const { currentUser, scopedState, addCalendarEvent, deleteCalendarEvent, pushToast } = useApp();

  const canCreate = currentUser?.role !== 'parent';
  const [view, setView] = useState<'month' | 'week'>('month');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<CalendarEventType>('meeting');
  const [date, setDate] = useState('2026-12-10');
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:00');
  const [location, setLocation] = useState('قاعة الاجتماعات الرئيسية');
  const [participantsText, setParticipantsText] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState('30');
  const [err, setErr] = useState('');

  // Unified items: meetings/events + assignment deadlines + task deadlines
  const unifiedItems = useMemo(() => {
    const items = [
      ...scopedState.events.map((e) => ({
        id: e.id,
        title: e.title,
        type: e.type,
        date: e.date,
        time: `${e.startTime} – ${e.endTime}`,
        location: e.location,
        participants: e.participants,
        notes: e.notes,
        reminderMinutes: e.reminderMinutes,
        deletable: true,
      })),
      ...scopedState.assignments.map((a) => ({
        id: `asg-${a.id}`,
        title: a.title,
        type: 'exam' as CalendarEventType,
        date: a.dueDate,
        time: '23:59',
        location: t.nav.assignments,
        participants: [],
        notes: a.description,
        reminderMinutes: 60,
        deletable: false,
      })),
      ...scopedState.tasks.map((tk) => ({
        id: `tsk-${tk.id}`,
        title: tk.title,
        type: 'task' as CalendarEventType,
        date: tk.dueDate,
        time: '16:00',
        location: tk.assigneeName,
        participants: [tk.assigneeName],
        notes: tk.description,
        reminderMinutes: 30,
        deletable: false,
      })),
    ];
    return items.sort((a, b) => a.date.localeCompare(b.date));
  }, [scopedState.events, scopedState.assignments, scopedState.tasks, t.nav.assignments]);

  // December 2026 calendar days (starts Tuesday Dec 1, 2026 -> 31 days)
  const monthDays = useMemo(() => {
    const days: { iso: string; dayNum: number }[] = [];
    for (let d = 1; d <= 31; d += 1) {
      days.push({
        iso: `2026-12-${String(d).padStart(2, '0')}`,
        dayNum: d,
      });
    }
    return days;
  }, []);

  const visibleDays = view === 'month' ? monthDays : monthDays.slice(0, 14);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, typeof unifiedItems>();
    for (const item of unifiedItems) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [unifiedItems]);

  const typeLabel = (tp: CalendarEventType) => {
    if (tp === 'meeting') return t.calendar.typeMeeting;
    if (tp === 'exam') return t.calendar.typeExam;
    if (tp === 'event') return t.calendar.typeEvent;
    return t.calendar.typeTask;
  };

  const typeTone = (tp: CalendarEventType) => {
    if (tp === 'exam') return 'text-red-700 dark:text-red-400';
    if (tp === 'meeting') return 'text-blue-800 dark:text-blue-400';
    if (tp === 'event') return 'text-emerald-700 dark:text-emerald-400';
    return 'text-amber-700 dark:text-amber-400';
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || !location.trim()) {
      setErr(t.common.errorRequired);
      return;
    }
    addCalendarEvent({
      title: title.trim(),
      type,
      date,
      startTime,
      endTime,
      location: location.trim(),
      participants: participantsText
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      notes: notes.trim(),
      reminderMinutes: Number(reminderMinutes) || 30,
      createdBy: currentUser?.id ?? 'user-director-1',
    });
    setTitle('');
    setParticipantsText('');
    setNotes('');
    setErr('');
    setModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.calendar.title}
        subtitle={t.calendar.subtitle}
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setView('month')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  view === 'month'
                    ? 'bg-blue-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.calendar.monthView}
              </button>
              <button
                type="button"
                onClick={() => setView('week')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  view === 'week'
                    ? 'bg-blue-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.calendar.weekView}
              </button>
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.calendar.addMeeting}</span>
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <CalendarIcon className="h-4 w-4 text-blue-800 dark:text-blue-400" />
              <span>
                {new Intl.DateTimeFormat(meta.intlLocale, {
                  month: 'long',
                  year: 'numeric',
                }).format(new Date('2026-12-01T00:00:00'))}
              </span>
            </div>
            <span className="font-mono-tabular text-xs text-slate-500">
              {unifiedItems.length} {t.calendar.upcomingList}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {visibleDays.map((d) => {
              const dayItems = itemsByDate.get(d.iso) ?? [];
              const isToday = d.iso === '2026-12-04';
              return (
                <div
                  key={d.iso}
                  className={`min-h-[86px] rounded-lg border p-2 ${
                    isToday
                      ? 'border-blue-600 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono-tabular text-xs font-bold ${
                        isToday
                          ? 'text-blue-800 dark:text-blue-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {d.dayNum}
                    </span>
                    {isToday && (
                      <span className="text-[10px] font-bold text-blue-800 dark:text-blue-300">
                        {t.common.today}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {dayItems.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        title={item.title}
                        className={`truncate text-[11px] font-semibold ${typeTone(item.type)}`}
                      >
                        {item.title}
                      </div>
                    ))}
                    {dayItems.length > 2 && (
                      <div className="font-mono-tabular text-[10px] text-slate-500">
                        +{dayItems.length - 2}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Upcoming Events & Meetings List */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t.calendar.upcomingList}
          </h2>
          {scopedState.events.length === 0 ? (
            <div className="mt-4">
              <EmptyState title={t.common.noData} />
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {scopedState.events.map((evt) => (
                <div key={evt.id} className="py-3.5 first:pt-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`text-[11px] font-bold ${typeTone(evt.type)}`}>
                        {typeLabel(evt.type)} · {formatDate(evt.date)}
                      </span>
                      <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        {evt.title}
                      </h3>
                    </div>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteCalendarEvent(evt.id);
                          pushToast(t.common.successDeleted, 'info');
                        }}
                        aria-label={`${t.common.delete} ${evt.title}`}
                        className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>
                        {evt.location} ({evt.startTime} – {evt.endTime})
                      </span>
                    </div>
                    {evt.participants.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{evt.participants.join('، ')}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <Bell className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>
                        {t.calendar.reminder}: {evt.reminderMinutes} {t.calendar.minutesBefore}
                      </span>
                    </div>
                  </div>
                  {evt.notes && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{evt.notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Meeting / Event Modal */}
      <Modal open={modalOpen} title={t.calendar.addMeeting} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.calendar.eventTitle}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.calendar.eventType}</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CalendarEventType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="meeting">{t.calendar.typeMeeting}</option>
                <option value="exam">{t.calendar.typeExam}</option>
                <option value="event">{t.calendar.typeEvent}</option>
                <option value="task">{t.calendar.typeTask}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.date}</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.timetable.startTime}</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.timetable.endTime}</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.calendar.reminder}</label>
              <input
                type="number"
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.calendar.location}</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.calendar.participants}</label>
            <input
              type="text"
              value={participantsText}
              onChange={(e) => setParticipantsText(e.target.value)}
              placeholder="أ. كريم بن يوسف, أ. أمينة منصوري"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.notes}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          {err && <p className="text-xs font-semibold text-red-600">{err}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
