import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Copy,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { EmptyState, Modal, PageHeader } from '../ui/Primitives';
import {
  WITHDRAWAL_MINIMUM_DZD,
  buildReferralLink,
  canRequestWithdrawal,
} from '../../utils/subscriptionLogic';
import type { PayoutMethod } from '../../types/edu';

export function CommissionPage() {
  const { t, formatDate, formatNumber } = useI18n();
  const {
    authMode,
    authReady,
    currentUser,
    setViewMode,
    wallet,
    myReferrals,
    myWithdrawals,
    billingBusy,
    refreshBillingAndCommission,
    requestWithdrawal,
    pushToast,
  } = useApp();

  const [copied, setCopied] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [amount, setAmount] = useState<string>(String(WITHDRAWAL_MINIMUM_DZD));
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>('ccp');
  const [accountDetails, setAccountDetails] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const canQueryCloud = authReady && authMode === 'firebase' && Boolean(currentUser?.emailVerified);

  useEffect(() => {
    if (canQueryCloud) {
      void refreshBillingAndCommission();
    }
  }, [canQueryCloud, refreshBillingAndCommission]);

  const userKey = currentUser?.uid || currentUser?.id || 'demo-user';
  const referralLink = buildReferralLink(
    typeof window !== 'undefined' ? window.location.origin : 'https://edu-organize.ai.studio',
    userKey
  );

  const balance = wallet?.balance ?? 0;
  const totalEarned = wallet?.totalEarned ?? 0;
  const totalWithdrawn = wallet?.totalWithdrawn ?? 0;
  const eligibleForWithdrawal = canRequestWithdrawal(balance);
  const progressPct = Math.min(100, Math.round((balance / WITHDRAWAL_MINIMUM_DZD) * 100));

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      pushToast(t.referral.linkCopied, 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      pushToast(referralLink, 'info');
    }
  };

  const openWithdrawModal = () => {
    if (!eligibleForWithdrawal) return;
    setAmount(String(balance));
    setAccountDetails('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const numericAmount = Math.floor(Number(amount));
    if (!canRequestWithdrawal(balance, numericAmount)) {
      setFormError(t.referral.invalidAmount);
      return;
    }
    if (accountDetails.trim().length < 4) {
      setFormError(t.referral.accountDetailsLabel);
      return;
    }

    const res = await requestWithdrawal({
      amount: numericAmount,
      payoutMethod,
      accountDetails: accountDetails.trim(),
    });
    if (!res.ok) {
      setFormError(res.error || t.common.errorGeneric);
      return;
    }
    setModalOpen(false);
    pushToast(t.referral.withdrawSuccess, 'success');
  };

  const methodLabel = (method: PayoutMethod) => {
    if (method === 'baridimob') return t.referral.methodBaridimob;
    if (method === 'bank') return t.referral.methodBank;
    return t.referral.methodCcp;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.referral.pageTitle}
        subtitle={t.referral.pageSubtitle}
        actions={
          canQueryCloud ? (
            <button
              type="button"
              onClick={() => void refreshBillingAndCommission()}
              disabled={billingBusy}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${billingBusy ? 'animate-spin' : ''}`} />
              <span>{t.adminConsole.refreshData}</span>
            </button>
          ) : undefined
        }
      />

      {authMode !== 'firebase' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
            <p className="leading-relaxed font-medium">{t.billing.chargilyAuthRequired}</p>
          </div>
          <button
            type="button"
            onClick={() => setViewMode('login')}
            className="rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
          >
            {t.auth.signInBtn}
          </button>
        </div>
      )}

      {authMode === 'firebase' && currentUser && !currentUser.emailVerified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="leading-relaxed font-semibold">{t.auth.emailNotVerified}</p>
          </div>
          <button
            type="button"
            onClick={() => setViewMode('login')}
            className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600 cursor-pointer"
          >
            {t.auth.signInBtn}
          </button>
        </div>
      )}

      {/* Referral Link Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.referral.linkCardTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t.referral.linkCardDesc}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-blue-900 dark:text-blue-300">
              <span>{t.referral.monthlyRewardNote}</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span>{t.referral.annualRewardNote}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:min-w-[420px]">
            <input
              type="text"
              readOnly
              dir="ltr"
              value={referralLink}
              aria-label={t.referral.linkCardTitle}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono-tabular text-xs font-medium text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
            />
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{t.referral.copyLinkBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Wallet KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.referral.balanceLabel}</span>
            <Wallet className="h-4 w-4 text-blue-800 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatNumber(balance, 0)}{' '}
            <span className="text-sm font-bold text-slate-500">{t.billing.currencyDzd}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.referral.earnedLabel}</span>
            <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatNumber(totalEarned, 0)}{' '}
            <span className="text-sm font-bold text-slate-500">{t.billing.currencyDzd}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.referral.withdrawnLabel}</span>
            <Send className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatNumber(totalWithdrawn, 0)}{' '}
            <span className="text-sm font-bold text-slate-500">{t.billing.currencyDzd}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.referral.minThresholdLabel}</span>
            <Users className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatNumber(WITHDRAWAL_MINIMUM_DZD, 0)}{' '}
            <span className="text-sm font-bold text-slate-500">{t.billing.currencyDzd}</span>
          </div>
        </div>
      </div>

      {/* Withdrawal Progress & Gated Button (>= 3000 DZD) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-300">{t.referral.progressLabel}</span>
              <span className="font-mono-tabular text-slate-900 dark:text-white">
                {formatNumber(balance, 0)} / {formatNumber(WITHDRAWAL_MINIMUM_DZD, 0)}{' '}
                {t.billing.currencyDzd} ({progressPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  eligibleForWithdrawal ? 'bg-emerald-600' : 'bg-blue-700 dark:bg-blue-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {!eligibleForWithdrawal && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>{t.referral.thresholdNotReached}</span>
              </p>
            )}
          </div>

          {eligibleForWithdrawal && (
            <button
              type="button"
              onClick={openWithdrawModal}
              disabled={billingBusy || !canQueryCloud}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t.referral.requestWithdrawBtn}</span>
            </button>
          )}
        </div>
      </section>

      {/* Referrals Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          {t.referral.referralsTableTitle} ({formatNumber(myReferrals.length, 0)})
        </h2>
        {myReferrals.length === 0 ? (
          <div className="mt-4">
            <EmptyState title={t.referral.noReferrals} />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pe-4 text-start font-semibold">
                    {t.referral.referredUserLabel}
                  </th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.common.status}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.referral.planSubscribedLabel}
                  </th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.referral.commissionLabel}
                  </th>
                  <th className="py-2.5 ps-4 text-start font-semibold">{t.common.date}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myReferrals.map((refItem) => (
                  <tr key={refItem.id}>
                    <td className="py-3 pe-4">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {refItem.referredName}
                      </div>
                      <div dir="ltr" className="text-[11px] text-slate-500 dark:text-slate-400">
                        {refItem.referredEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          refItem.status === 'subscribed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {refItem.status === 'subscribed'
                          ? t.referral.statusSubscribed
                          : t.referral.statusRegistered}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                      {refItem.plan === 'annual'
                        ? t.billing.annualTitle
                        : refItem.plan === 'monthly'
                          ? t.billing.monthlyTitle
                          : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                      +{formatNumber(refItem.commissionAmount, 0)} {t.billing.currencyDzd}
                    </td>
                    <td className="py-3 ps-4 font-mono-tabular text-slate-500 dark:text-slate-400">
                      {formatDate(refItem.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Personal Withdrawals History */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          {t.referral.withdrawalsHistoryTitle} ({formatNumber(myWithdrawals.length, 0)})
        </h2>
        {myWithdrawals.length === 0 ? (
          <div className="mt-4">
            <EmptyState title={t.referral.noWithdrawals} />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pe-4 text-start font-semibold">{t.referral.amountLabel}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.referral.payoutMethodLabel}
                  </th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.referral.accountDetailsLabel}
                  </th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.common.status}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.adminConsole.adminNoteLabel}
                  </th>
                  <th className="py-2.5 ps-4 text-start font-semibold">{t.common.date}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myWithdrawals.map((wd) => (
                  <tr key={wd.id}>
                    <td className="py-3 pe-4 font-mono-tabular font-bold text-slate-900 dark:text-white">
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
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {wd.adminNote || '—'}
                    </td>
                    <td className="py-3 ps-4 font-mono-tabular text-slate-500 dark:text-slate-400">
                      {formatDate(wd.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Withdrawal Request Modal */}
      <Modal
        open={modalOpen}
        title={t.referral.modalTitle}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmitWithdrawal(e)} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.referral.amountLabel}
            </label>
            <input
              type="number"
              min={WITHDRAWAL_MINIMUM_DZD}
              max={balance}
              step={100}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.referral.payoutMethodLabel}
            </label>
            <select
              value={payoutMethod}
              onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="ccp">{t.referral.methodCcp}</option>
              <option value="baridimob">{t.referral.methodBaridimob}</option>
              <option value="bank">{t.referral.methodBank}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.referral.accountDetailsLabel}
            </label>
            <input
              type="text"
              required
              dir="ltr"
              placeholder="0079999900..."
              value={accountDetails}
              onChange={(e) => setAccountDetails(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={billingBusy}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
            >
              {t.referral.submitWithdrawBtn}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
