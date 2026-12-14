import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { EmptyState, Modal, PageHeader } from '../ui/Primitives';
import type { PayoutMethod, WithdrawalRecord, WithdrawalStatus } from '../../types/edu';

export function WithdrawalsAdminPage() {
  const { t, formatDate, formatNumber } = useI18n();
  const {
    authMode,
    authReady,
    currentUser,
    isPlatformAdmin,
    adminOverview,
    billingBusy,
    refreshAdminOverview,
    reviewWithdrawal,
    pushToast,
  } = useApp();

  const [filter, setFilter] = useState<'all' | WithdrawalStatus>('all');
  const [selected, setSelected] = useState<{
    withdrawal: WithdrawalRecord;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [adminNote, setAdminNote] = useState('');

  const canQueryAdmin =
    authReady &&
    authMode === 'firebase' &&
    Boolean(currentUser?.emailVerified) &&
    isPlatformAdmin;

  useEffect(() => {
    if (canQueryAdmin) {
      void refreshAdminOverview();
    }
  }, [canQueryAdmin, refreshAdminOverview]);

  const filtered = useMemo(() => {
    if (filter === 'all') return adminOverview.withdrawals;
    return adminOverview.withdrawals.filter((w) => w.status === filter);
  }, [adminOverview.withdrawals, filter]);

  if (!isPlatformAdmin) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        <ShieldAlert className="mx-auto mb-2 h-6 w-6" />
        {t.common.noData}
      </div>
    );
  }

  const methodLabel = (method: PayoutMethod) => {
    if (method === 'baridimob') return t.referral.methodBaridimob;
    if (method === 'bank') return t.referral.methodBank;
    return t.referral.methodCcp;
  };

  const openDecisionModal = (withdrawal: WithdrawalRecord, decision: 'approved' | 'rejected') => {
    setSelected({ withdrawal, decision });
    setAdminNote('');
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const res = await reviewWithdrawal({
      withdrawal: selected.withdrawal,
      decision: selected.decision,
      adminNote,
    });
    if (!res.ok) {
      pushToast(res.error || t.common.errorGeneric, 'error');
      return;
    }
    setSelected(null);
    pushToast(t.adminConsole.decisionSuccess, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.adminConsole.withdrawalsTitle}
        subtitle={t.adminConsole.withdrawalsSubtitle}
        actions={
          <button
            type="button"
            onClick={() => void refreshAdminOverview()}
            disabled={billingBusy || !canQueryAdmin}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${billingBusy ? 'animate-spin' : ''}`} />
            <span>{t.adminConsole.refreshData}</span>
          </button>
        }
      />

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: t.adminConsole.filterAll },
            { id: 'pending', label: t.adminConsole.filterPending },
            { id: 'approved', label: t.adminConsole.filterApproved },
            { id: 'rejected', label: t.adminConsole.filterRejected },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-900 text-white dark:bg-blue-600'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Withdrawals List */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <EmptyState title={t.referral.noWithdrawals} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pe-4 text-start font-semibold">{t.auth.fullNameLabel}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.referral.amountLabel}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.referral.payoutMethodLabel}
                  </th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.referral.accountDetailsLabel}
                  </th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.common.status}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.common.date}</th>
                  <th className="py-2.5 ps-4 text-start font-semibold">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((wd) => (
                  <tr key={wd.id}>
                    <td className="py-3 pe-4">
                      <div className="font-bold text-slate-900 dark:text-white">{wd.userName}</div>
                      <div dir="ltr" className="text-[11px] text-slate-500 dark:text-slate-400">
                        {wd.userEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {formatNumber(wd.amount, 0)} {wd.currency}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                      {methodLabel(wd.payoutMethod)}
                    </td>
                    <td
                      dir="ltr"
                      className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-300"
                    >
                      {wd.accountDetails}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          wd.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : wd.status === 'rejected'
                              ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {wd.status === 'approved'
                          ? t.referral.statusApproved
                          : wd.status === 'rejected'
                            ? t.referral.statusRejected
                            : t.referral.statusPending}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-500 dark:text-slate-400">
                      {formatDate(wd.createdAt)}
                    </td>
                    <td className="py-3 ps-4">
                      {wd.status === 'pending' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDecisionModal(wd, 'approved')}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-600 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{t.adminConsole.approveBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDecisionModal(wd, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>{t.adminConsole.rejectBtn}</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {wd.adminNote || '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(selected)}
        title={
          selected?.decision === 'approved'
            ? t.adminConsole.confirmApproveTitle
            : t.adminConsole.confirmRejectTitle
        }
        onClose={() => setSelected(null)}
      >
        <form onSubmit={(e) => void handleConfirmDecision(e)} className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {selected?.decision === 'approved'
              ? t.adminConsole.confirmApproveMsg
              : t.adminConsole.confirmRejectMsg}
          </p>

          {selected && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div className="font-bold text-slate-900 dark:text-white">
                {selected.withdrawal.userName} ·{' '}
                <span className="font-mono-tabular">
                  {formatNumber(selected.withdrawal.amount, 0)} {selected.withdrawal.currency}
                </span>
              </div>
              <div dir="ltr" className="mt-1 font-mono-tabular text-slate-600 dark:text-slate-400">
                {selected.withdrawal.accountDetails}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.adminConsole.adminNoteLabel}
            </label>
            <textarea
              rows={3}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={billingBusy}
              className={`rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50 ${
                selected?.decision === 'approved'
                  ? 'bg-emerald-700 hover:bg-emerald-600'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {selected?.decision === 'approved'
                ? t.adminConsole.approveBtn
                : t.adminConsole.rejectBtn}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
