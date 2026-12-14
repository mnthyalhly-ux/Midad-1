import React, { useMemo, useState } from 'react';
import { Inbox, Mail, Megaphone, Plus, Send, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { EmptyState, Modal, PageHeader } from '../ui/Primitives';
import { GmailWorkspacePanel } from './GmailWorkspacePanel';
import type { AnnouncementCategory, UserRole } from '../../types/edu';

export function AnnouncementsPage() {
  const { t, lang, formatDate } = useI18n();
  const {
    currentUser,
    scopedState,
    fullState,
    addAnnouncement,
    deleteAnnouncement,
    sendMessage,
    markMessageRead,
    pushToast,
  } = useApp();

  const canPublish = currentUser?.role !== 'parent';
  const [tab, setTab] = useState<'announcements' | 'messages' | 'gmail'>('announcements');
  const [catFilter, setCatFilter] = useState<'all' | AnnouncementCategory>('all');

  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [msgModalOpen, setMsgModalOpen] = useState(false);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('general');
  const [targetScope, setTargetScope] = useState<'all' | 'class' | 'role'>('all');
  const [targetId, setTargetId] = useState('');
  const [annErr, setAnnErr] = useState('');

  // Message form
  const [recipientId, setRecipientId] = useState(
    fullState.users.find((u) => u.id !== currentUser?.id)?.id ?? ''
  );
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [msgErr, setMsgErr] = useState('');

  const categoryLabel = (cat: AnnouncementCategory) => {
    const map: Record<AnnouncementCategory, string> = {
      general: t.announcements.catGeneral,
      exams: t.announcements.catExams,
      meeting: t.announcements.catMeeting,
      activity: t.announcements.catActivity,
      holiday: t.announcements.catHoliday,
    };
    return map[cat];
  };

  const filteredAnnouncements = useMemo(() => {
    if (catFilter === 'all') return scopedState.announcements;
    return scopedState.announcements.filter((a) => a.category === catFilter);
  }, [scopedState.announcements, catFilter]);

  const recipients = useMemo(
    () => fullState.users.filter((u) => u.id !== currentUser?.id),
    [fullState.users, currentUser?.id]
  );

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) {
      setAnnErr(t.common.errorRequired);
      return;
    }
    addAnnouncement({
      title: annTitle.trim(),
      body: annBody.trim(),
      category: annCategory,
      targetScope,
      targetId: targetScope === 'all' ? undefined : targetId || undefined,
      authorId: currentUser?.id ?? 'user-director-1',
      authorName:
        lang === 'ar'
          ? currentUser?.name ?? ''
          : currentUser?.nameFr || currentUser?.name || '',
    });
    setAnnTitle('');
    setAnnBody('');
    setAnnErr('');
    setAnnModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientId || !msgSubject.trim() || !msgBody.trim()) {
      setMsgErr(t.common.errorRequired);
      return;
    }
    const rec = recipients.find((u) => u.id === recipientId);
    sendMessage({
      senderId: currentUser?.id ?? 'user-director-1',
      senderName:
        lang === 'ar'
          ? currentUser?.name ?? ''
          : currentUser?.nameFr || currentUser?.name || '',
      senderRole: currentUser?.role ?? 'director',
      recipientId,
      recipientName: rec ? (lang === 'ar' ? rec.name : rec.nameFr) : '',
      subject: msgSubject.trim(),
      body: msgBody.trim(),
    });
    setMsgSubject('');
    setMsgBody('');
    setMsgErr('');
    setMsgModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.announcements.title}
        subtitle={t.announcements.subtitle}
        actions={
          <>
            <button
              type="button"
              onClick={() => setMsgModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t.announcements.newMessage}</span>
            </button>
            {canPublish && (
              <button
                type="button"
                onClick={() => setAnnModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.announcements.newAnnouncement}</span>
              </button>
            )}
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap max-w-full gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('announcements')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'announcements'
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" />
            <span>
              {t.announcements.tabAnnouncements} ({scopedState.announcements.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('messages')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'messages'
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>
              {t.announcements.tabMessages} ({scopedState.messages.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('gmail')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'gmail'
                ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Inbox className="h-3.5 w-3.5" />
            <span>{t.gmail.tabGmail}</span>
          </button>
        </div>

        {tab === 'announcements' && (
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'general', 'exams', 'meeting', 'activity', 'holiday'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  catFilter === cat
                    ? 'bg-blue-900 text-white dark:bg-blue-600'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cat === 'all' ? t.common.all : categoryLabel(cat)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Announcements List */}
      {tab === 'announcements' && (
        <div className="space-y-4">
          {filteredAnnouncements.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : (
            filteredAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-blue-800 dark:text-blue-400">
                      {categoryLabel(ann.category)} · {formatDate(ann.createdAt)} ·{' '}
                      {ann.targetScope === 'all'
                        ? t.announcements.scopeAll
                        : ann.targetScope === 'class'
                          ? fullState.classrooms.find((c) => c.id === ann.targetId)?.name ??
                            t.announcements.scopeClass
                          : t.roles[(ann.targetId as UserRole) ?? 'teacher']}
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-slate-950 dark:text-white">
                      {ann.title}
                    </h3>
                  </div>
                  {canPublish && (
                    <button
                      type="button"
                      onClick={() => {
                        deleteAnnouncement(ann.id);
                        pushToast(t.common.successDeleted, 'info');
                      }}
                      aria-label={`${t.common.delete} ${ann.title}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {ann.body}
                </p>
                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  {ann.authorName}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Messages Inbox */}
      {tab === 'messages' && (
        <div className="space-y-3">
          {scopedState.messages.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : (
            scopedState.messages.map((msg) => (
              <div
                key={msg.id}
                onClick={() => !msg.read && markMessageRead(msg.id)}
                className={`rounded-xl border p-5 transition-colors ${
                  msg.read
                    ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    : 'border-blue-300 bg-blue-50/40 dark:border-blue-800 dark:bg-blue-950/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    <strong className="text-slate-900 dark:text-white">{msg.senderName}</strong> →{' '}
                    {msg.recipientName}
                  </span>
                  <span className="font-mono-tabular">{formatDate(msg.createdAt)}</span>
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-slate-950 dark:text-white">
                  {msg.subject}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {msg.body}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Gmail Integration */}
      {tab === 'gmail' && <GmailWorkspacePanel />}

      {/* New Announcement Modal */}
      <Modal
        open={annModalOpen}
        title={t.announcements.newAnnouncement}
        onClose={() => setAnnModalOpen(false)}
      >
        <form onSubmit={handlePublish} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.announcements.subject}</label>
            <input
              type="text"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.announcements.category}</label>
              <select
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value as AnnouncementCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="general">{t.announcements.catGeneral}</option>
                <option value="exams">{t.announcements.catExams}</option>
                <option value="meeting">{t.announcements.catMeeting}</option>
                <option value="activity">{t.announcements.catActivity}</option>
                <option value="holiday">{t.announcements.catHoliday}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.announcements.targetScope}
              </label>
              <select
                value={targetScope}
                onChange={(e) => {
                  const val = e.target.value as 'all' | 'class' | 'role';
                  setTargetScope(val);
                  if (val === 'class') setTargetId(fullState.classrooms[0]?.id ?? '');
                  if (val === 'role') setTargetId('teacher');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">{t.announcements.scopeAll}</option>
                <option value="class">{t.announcements.scopeClass}</option>
                <option value="role">{t.announcements.scopeRole}</option>
              </select>
            </div>
          </div>

          {targetScope === 'class' && (
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.timetable.classroom}</label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {fullState.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetScope === 'role' && (
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.landing.navRoles}</label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="teacher">{t.roles.teacher}</option>
                <option value="parent">{t.roles.parent}</option>
                <option value="admin">{t.roles.admin}</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold">{t.announcements.messageBody}</label>
            <textarea
              rows={4}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          {annErr && <p className="text-xs font-semibold text-red-600">{annErr}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAnnModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
            >
              {t.announcements.publish}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Message Modal */}
      <Modal
        open={msgModalOpen}
        title={t.announcements.newMessage}
        onClose={() => setMsgModalOpen(false)}
      >
        <form onSubmit={handleSendMessage} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.announcements.recipient}</label>
            <select
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {recipients.map((u) => (
                <option key={u.id} value={u.id}>
                  {lang === 'ar' ? u.name : u.nameFr} ({t.roles[u.role]})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.announcements.subject}</label>
            <input
              type="text"
              value={msgSubject}
              onChange={(e) => setMsgSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.announcements.messageBody}</label>
            <textarea
              rows={4}
              value={msgBody}
              onChange={(e) => setMsgBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          {msgErr && <p className="text-xs font-semibold text-red-600">{msgErr}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMsgModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
            >
              {t.announcements.send}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
