import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Inbox,
  LogOut,
  Mail,
  MailCheck,
  MailOpen,
  RefreshCw,
  Reply,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import {
  GmailAuthError,
  getGmailProfile,
  listGmailMessages,
  sendGmailMessage,
  setGmailMessageReadStatus,
  trashGmailMessage,
} from '../../services/gmailService';
import { extractEmailAddress, type ParsedGmailMessage } from '../../utils/gmailHelpers';
import { ConfirmModal, EmptyState, Modal } from '../ui/Primitives';
import { GoogleSignInButton } from '../ui/GoogleSignInButton';

type PendingMutation =
  | {
      type: 'send';
      to: string;
      subject: string;
      body: string;
      threadId?: string;
    }
  | {
      type: 'trash';
      message: ParsedGmailMessage;
    }
  | {
      type: 'toggleRead';
      message: ParsedGmailMessage;
      markAsRead: boolean;
    };

export function GmailWorkspacePanel() {
  const { t, lang } = useI18n();
  const {
    gmailAccessToken,
    gmailEmail,
    connectGmail,
    disconnectGmail,
    clearGmailToken,
    fullState,
    pushToast,
  } = useApp();

  const [folder, setFolder] = useState<'INBOX' | 'SENT'>('INBOX');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [messages, setMessages] = useState<ParsedGmailMessage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [profileEmail, setProfileEmail] = useState<string | null>(gmailEmail);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Compose modal state
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeThreadId, setComposeThreadId] = useState<string | undefined>(undefined);
  const [composeErr, setComposeErr] = useState('');

  // Mandatory explicit confirmation dialog state before any mutating/destructive Gmail API call
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  const contactSuggestions = useMemo(() => {
    const entries: { label: string; email: string }[] = [];
    const seen = new Set<string>();
    for (const u of fullState.users) {
      const em = u.email.trim().toLowerCase();
      if (em && !seen.has(em)) {
        seen.add(em);
        entries.push({ label: lang === 'ar' ? u.name : u.nameFr, email: u.email });
      }
    }
    for (const s of fullState.students) {
      const em = s.parentEmail.trim().toLowerCase();
      if (em && !seen.has(em)) {
        seen.add(em);
        entries.push({ label: `${s.parentName} (${s.fullName})`, email: s.parentEmail });
      }
    }
    return entries;
  }, [fullState.users, fullState.students, lang]);

  const loadMessages = useCallback(async () => {
    if (!gmailAccessToken) return;
    setLoading(true);
    setAuthError('');
    try {
      const [list, profile] = await Promise.all([
        listGmailMessages(gmailAccessToken, {
          labelIds: [folder],
          query: activeQuery,
          maxResults: 15,
        }),
        profileEmail ? Promise.resolve(null) : getGmailProfile(gmailAccessToken).catch(() => null),
      ]);
      if (profile?.emailAddress) {
        setProfileEmail(profile.emailAddress);
      }
      setMessages(list);
      setSelectedId((prev) =>
        prev && list.some((m) => m.id === prev) ? prev : list[0]?.id ?? null
      );
    } catch (err) {
      if (err instanceof GmailAuthError) {
        clearGmailToken();
        setAuthError(t.gmail.sessionExpired);
      } else {
        setAuthError(err instanceof Error ? err.message : t.common.errorGeneric);
      }
    } finally {
      setLoading(false);
    }
  }, [gmailAccessToken, folder, activeQuery, profileEmail, clearGmailToken, t.gmail.sessionExpired, t.common.errorGeneric]);

  useEffect(() => {
    setProfileEmail(gmailEmail);
  }, [gmailEmail]);

  useEffect(() => {
    if (gmailAccessToken) {
      void loadMessages();
    } else {
      setMessages([]);
      setSelectedId(null);
    }
  }, [gmailAccessToken, loadMessages]);

  const handleConnect = async () => {
    setConnecting(true);
    setAuthError('');
    const res = await connectGmail();
    setConnecting(false);
    if (!res.ok) {
      setAuthError(res.error || t.common.errorGeneric);
    }
  };

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedId) ?? null,
    [messages, selectedId]
  );

  const openCompose = (prefill?: { to?: string; subject?: string; body?: string; threadId?: string }) => {
    setComposeTo(prefill?.to ?? '');
    setComposeSubject(prefill?.subject ?? '');
    setComposeBody(prefill?.body ?? '');
    setComposeThreadId(prefill?.threadId);
    setComposeErr('');
    setComposeOpen(true);
  };

  const handleComposeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeTo.includes('@') || !composeSubject.trim() || !composeBody.trim()) {
      setComposeErr(t.common.errorRequired);
      return;
    }
    setComposeErr('');
    setPendingMutation({
      type: 'send',
      to: composeTo.trim(),
      subject: composeSubject.trim(),
      body: composeBody.trim(),
      threadId: composeThreadId,
    });
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation || !gmailAccessToken) return;
    setMutating(true);
    try {
      if (pendingMutation.type === 'send') {
        await sendGmailMessage(gmailAccessToken, {
          to: pendingMutation.to,
          subject: pendingMutation.subject,
          body: pendingMutation.body,
          threadId: pendingMutation.threadId,
        });
        setComposeOpen(false);
        setPendingMutation(null);
        pushToast(t.gmail.sendSuccess, 'success');
        if (folder === 'SENT') {
          await loadMessages();
        }
      } else if (pendingMutation.type === 'trash') {
        await trashGmailMessage(gmailAccessToken, pendingMutation.message.id);
        setMessages((prev) => prev.filter((m) => m.id !== pendingMutation.message.id));
        if (selectedId === pendingMutation.message.id) {
          setSelectedId(null);
        }
        setPendingMutation(null);
        pushToast(t.gmail.trashSuccess, 'info');
      } else if (pendingMutation.type === 'toggleRead') {
        await setGmailMessageReadStatus(
          gmailAccessToken,
          pendingMutation.message.id,
          pendingMutation.markAsRead
        );
        setMessages((prev) =>
          prev.map((m) =>
            m.id === pendingMutation.message.id
              ? { ...m, unread: !pendingMutation.markAsRead }
              : m
          )
        );
        setPendingMutation(null);
        pushToast(t.gmail.readUpdated, 'success');
      }
    } catch (err) {
      setPendingMutation(null);
      if (err instanceof GmailAuthError) {
        clearGmailToken();
        setAuthError(t.gmail.sessionExpired);
        pushToast(t.gmail.sessionExpired, 'error');
      } else {
        pushToast(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
      }
    } finally {
      setMutating(false);
    }
  };

  // Disconnected / Needs Google OAuth Token view
  if (!gmailAccessToken) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
          <Mail className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-950 dark:text-white">
          {t.gmail.connectTitle}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {t.gmail.connectDesc}
        </p>

        {authError && (
          <div className="mx-auto mt-4 max-w-md rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {authError}
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <GoogleSignInButton
            label={connecting ? t.common.loading : t.gmail.signInGoogleOfficial}
            onClick={handleConnect}
            disabled={connecting}
          />
        </div>
      </div>
    );
  }

  const confirmDialogProps = (() => {
    if (!pendingMutation) return null;
    if (pendingMutation.type === 'send') {
      return {
        title: t.gmail.confirmSendTitle,
        message: `${t.gmail.confirmSendDesc}\n${pendingMutation.to}\n\n${t.gmail.subject}: ${pendingMutation.subject}`,
        confirmLabel: mutating ? t.common.loading : t.gmail.sendBtn,
        tone: 'primary' as const,
      };
    }
    if (pendingMutation.type === 'trash') {
      return {
        title: t.gmail.confirmTrashTitle,
        message: `${t.gmail.confirmTrashDesc}\n${pendingMutation.message.subject}`,
        confirmLabel: mutating ? t.common.loading : t.gmail.trashBtn,
        tone: 'danger' as const,
      };
    }
    return {
      title: t.gmail.confirmReadTitle,
      message: `${t.gmail.confirmReadDesc}\n${pendingMutation.message.subject}`,
      confirmLabel: mutating ? t.common.loading : t.gmail.confirmActionBtn,
      tone: 'primary' as const,
    };
  })();

  return (
    <div className="space-y-4">
      {/* Gmail Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setFolder('INBOX')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                folder === 'INBOX'
                  ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>{t.gmail.inbox}</span>
            </button>
            <button
              type="button"
              onClick={() => setFolder('SENT')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                folder === 'SENT'
                  ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-800 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t.gmail.sent}</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveQuery(searchInput.trim());
            }}
            className="flex w-full items-center gap-1.5 sm:w-auto"
          >
            <div className="relative min-w-0 flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 start-2.5" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.gmail.searchPlaceholder}
                aria-label={t.gmail.searchPlaceholder}
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pe-2.5 ps-8 text-xs text-slate-900 focus:border-blue-700 focus:outline-none sm:w-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
            >
              {t.common.search}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profileEmail && (
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {t.gmail.connectedAs}{' '}
              <strong dir="ltr" className="font-mono-tabular text-slate-900 dark:text-slate-200">
                {profileEmail}
              </strong>
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadMessages()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.gmail.refresh}</span>
          </button>
          <button
            type="button"
            onClick={() => openCompose()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{t.gmail.compose}</span>
          </button>
          <button
            type="button"
            onClick={disconnectGmail}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.gmail.disconnect}</span>
          </button>
        </div>
      </div>

      {authError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {authError}
        </div>
      )}

      {/* Split Inbox / Message Viewer */}
      {loading && messages.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {t.common.loading}
        </div>
      ) : messages.length === 0 ? (
        <EmptyState title={t.gmail.noMessages} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {messages.map((msg) => {
              const active = msg.id === selectedMessage?.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`block w-full rounded-xl border p-3.5 text-start transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                      : msg.unread
                        ? 'border-blue-200 bg-white hover:bg-slate-50 dark:border-blue-900/60 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white truncate">
                      {msg.unread && (
                        <span
                          className="inline-block h-2 w-2 shrink-0 rounded-full bg-blue-600"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">
                        {folder === 'SENT' ? msg.to || '-' : msg.from || '-'}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono-tabular text-[11px] text-slate-500">
                      {msg.date.slice(0, 16)}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-sm truncate ${
                      msg.unread
                        ? 'font-bold text-slate-950 dark:text-white'
                        : 'font-semibold text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {msg.subject}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {msg.snippet}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            {!selectedMessage ? (
              <div className="py-16 text-center text-sm text-slate-500">
                {t.gmail.selectMessageHint}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      {selectedMessage.subject}
                    </h3>
                    <div className="mt-1.5 space-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                      <div>
                        <span className="font-semibold">{t.gmail.fromLabel}:</span>{' '}
                        <span dir="ltr">{selectedMessage.from}</span>
                      </div>
                      {selectedMessage.to && (
                        <div>
                          <span className="font-semibold">{t.gmail.toLabel}:</span>{' '}
                          <span dir="ltr">{selectedMessage.to}</span>
                        </div>
                      )}
                      <div className="font-mono-tabular text-[11px] text-slate-500">
                        {selectedMessage.date}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openCompose({
                          to: extractEmailAddress(
                            folder === 'SENT' ? selectedMessage.to : selectedMessage.from
                          ),
                          subject: selectedMessage.subject.startsWith('Re:')
                            ? selectedMessage.subject
                            : `Re: ${selectedMessage.subject}`,
                          threadId: selectedMessage.threadId,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Reply className="h-3.5 w-3.5" />
                      <span>{t.gmail.replyBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setPendingMutation({
                          type: 'toggleRead',
                          message: selectedMessage,
                          markAsRead: selectedMessage.unread,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {selectedMessage.unread ? (
                        <MailCheck className="h-3.5 w-3.5" />
                      ) : (
                        <MailOpen className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {selectedMessage.unread ? t.gmail.markReadBtn : t.gmail.markUnreadBtn}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setPendingMutation({
                          type: 'trash',
                          message: selectedMessage,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.gmail.trashBtn}</span>
                    </button>
                  </div>
                </div>

                <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {selectedMessage.bodyText || selectedMessage.snippet}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compose / Reply Modal */}
      <Modal
        open={composeOpen}
        title={t.gmail.compose}
        onClose={() => setComposeOpen(false)}
      >
        <form onSubmit={handleComposeSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="gmail-to" className="mb-1 block text-xs font-semibold">
              {t.gmail.to}
            </label>
            <input
              id="gmail-to"
              type="email"
              list="gmail-contact-suggestions"
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              dir="ltr"
              placeholder="name@example.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <datalist id="gmail-contact-suggestions">
              {contactSuggestions.map((c) => (
                <option key={c.email} value={c.email}>
                  {c.label}
                </option>
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="gmail-subject" className="mb-1 block text-xs font-semibold">
              {t.gmail.subject}
            </label>
            <input
              id="gmail-subject"
              type="text"
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label htmlFor="gmail-body" className="mb-1 block text-xs font-semibold">
              {t.gmail.body}
            </label>
            <textarea
              id="gmail-body"
              rows={5}
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          {composeErr && <p className="text-xs font-semibold text-red-600">{composeErr}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t.gmail.sendBtn}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Mandatory User Confirmation Dialog before ANY Gmail API mutation */}
      {confirmDialogProps && (
        <ConfirmModal
          open={Boolean(pendingMutation)}
          title={confirmDialogProps.title}
          message={confirmDialogProps.message}
          confirmLabel={confirmDialogProps.confirmLabel}
          cancelLabel={t.common.cancel}
          tone={confirmDialogProps.tone}
          onConfirm={() => void executeConfirmedMutation()}
          onCancel={() => {
            if (!mutating) setPendingMutation(null);
          }}
        />
      )}
    </div>
  );
}
