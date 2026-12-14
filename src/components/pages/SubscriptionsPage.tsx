import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { PageHeader } from '../ui/Primitives';
import { SUBSCRIPTION_PLANS, isSubscriptionExpired } from '../../utils/subscriptionLogic';
import type { SubscriptionPlan } from '../../types/edu';

export function SubscriptionsPage() {
  const { t, formatDate, formatNumber } = useI18n();
  const {
    authMode,
    authReady,
    currentUser,
    setViewMode,
    chargilyConfigured,
    chargilyMode,
    currentSubscription,
    subscriptionHistory,
    billingBusy,
    billingError,
    startChargilySubscription,
    refreshBillingAndCommission,
    pushToast,
  } = useApp();

  const [actionError, setActionError] = useState<string | null>(null);
  const canQueryCloud = authReady && authMode === 'firebase' && Boolean(currentUser?.emailVerified);

  useEffect(() => {
    if (canQueryCloud) {
      void refreshBillingAndCommission().then((res) => {
        if (!res.ok && res.error) {
          setActionError(res.error);
        }
      });
    }
  }, [canQueryCloud, refreshBillingAndCommission]);

  const expired = currentSubscription ? isSubscriptionExpired(currentSubscription) : false;
  const active = Boolean(currentSubscription && !expired);

  const handleSubscribe = async (plan: SubscriptionPlan) => {
    setActionError(null);
    if (!canQueryCloud) {
      const msg =
        authMode === 'firebase' && currentUser && !currentUser.emailVerified
          ? t.auth.emailNotVerified
          : t.billing.chargilyAuthRequired;
      setActionError(msg);
      pushToast(msg, 'error');
      return;
    }
    const res = await startChargilySubscription(plan);
    if (!res.ok) {
      const msg =
        res.code === 'CHARGILY_NOT_CONFIGURED'
          ? t.billing.chargilyNotConfigured
          : res.error || t.billing.paymentFailed;
      setActionError(msg);
      pushToast(msg, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.billing.pageTitle}
        subtitle={t.billing.pageSubtitle}
        actions={
          canQueryCloud ? (
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                void refreshBillingAndCommission().then((res) => {
                  if (!res.ok && res.error) {
                    setActionError(res.error);
                  }
                });
              }}
              disabled={billingBusy}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${billingBusy ? 'animate-spin' : ''}`} />
              <span>{t.adminConsole.refreshData}</span>
            </button>
          ) : undefined
        }
      />

      {/* Chargily Pay Configuration / Auth Notices */}
      {!chargilyConfigured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed font-medium">{t.billing.chargilyNotConfigured}</p>
        </div>
      )}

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

      {(actionError || billingError) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <p className="leading-relaxed font-semibold">{actionError || billingError}</p>
          </div>
          {canQueryCloud && (
            <button
              type="button"
              disabled={billingBusy}
              onClick={() => {
                setActionError(null);
                void refreshBillingAndCommission().then((res) => {
                  if (!res.ok && res.error) {
                    setActionError(res.error);
                  }
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${billingBusy ? 'animate-spin' : ''}`} />
              <span>{t.billing.retryBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Current Subscription Status Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t.billing.currentStatusTitle}
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <CreditCard className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
            <span>{t.billing.chargilyBadge}</span>
            <span className="font-mono-tabular uppercase opacity-75">({chargilyMode})</span>
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.common.status}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-sm font-bold">
              {active ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {t.billing.statusActive}
                  </span>
                </>
              ) : expired ? (
                <>
                  <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <span className="text-red-700 dark:text-red-300">{t.billing.statusExpired}</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-slate-400" />
                  <span className="text-slate-600 dark:text-slate-300">{t.billing.statusNone}</span>
                </>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.billing.planLabel}
            </div>
            <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
              {currentSubscription
                ? currentSubscription.plan === 'annual'
                  ? t.billing.annualTitle
                  : t.billing.monthlyTitle
                : '—'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.billing.startDateLabel}
            </div>
            <div className="mt-1.5 font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
              {currentSubscription ? formatDate(currentSubscription.startDate) : '—'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.billing.endDateLabel}
            </div>
            <div className="mt-1.5 font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
              {currentSubscription ? formatDate(currentSubscription.endDate) : '—'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.billing.paymentIdLabel}
            </div>
            <div
              dir="ltr"
              className="mt-1.5 truncate font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {currentSubscription?.paymentId || '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Two Subscription Plan Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Monthly Plan: 500 DZD / 30 days */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t.billing.monthlyTitle}
              </h3>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono-tabular text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {t.billing.monthlyDurationLabel}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {t.billing.monthlyAudience}
            </p>

            <div className="mt-5 flex items-baseline gap-2 border-b border-slate-100 pb-5 dark:border-slate-800">
              <span className="font-mono-tabular text-3xl font-extrabold text-blue-950 dark:text-white">
                {formatNumber(SUBSCRIPTION_PLANS.monthly.priceDzd, 0)}
              </span>
              <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                {t.billing.currencyDzd} ({t.billing.currencyCode})
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                / {t.billing.monthlyDurationLabel}
              </span>
            </div>

            <ul className="mt-5 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{t.billing.featureAllModules}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{t.billing.featureReportsExport}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{t.billing.featureCloudSync}</span>
              </li>
              <li className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-300">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{t.billing.referralBonusMonthly}</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={billingBusy}
            onClick={() => void handleSubscribe('monthly')}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-blue-900 bg-white px-4 py-3 text-sm font-bold text-blue-900 transition-colors hover:bg-blue-50 disabled:opacity-50 dark:border-blue-500 dark:bg-slate-950 dark:text-blue-300 dark:hover:bg-blue-950/40 cursor-pointer"
          >
            <CreditCard className="h-4 w-4" />
            <span>{billingBusy ? t.billing.paymentVerifying : t.billing.monthlyBtn}</span>
          </button>
        </article>

        {/* Annual Plan: 4000 DZD / 365 days */}
        <article className="flex flex-col justify-between rounded-xl border-2 border-blue-900 bg-white p-6 dark:border-blue-500 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-blue-950 dark:text-white">
                {t.billing.annualTitle}
              </h3>
              <span className="rounded-md bg-blue-900 px-2.5 py-1 font-mono-tabular text-xs font-bold text-white dark:bg-blue-600">
                {t.billing.annualDurationLabel}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {t.billing.annualAudience}
            </p>

            <div className="mt-5 flex items-baseline gap-2 border-b border-slate-100 pb-5 dark:border-slate-800">
              <span className="font-mono-tabular text-3xl font-extrabold text-blue-900 dark:text-blue-300">
                {formatNumber(SUBSCRIPTION_PLANS.annual.priceDzd, 0)}
              </span>
              <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                {t.billing.currencyDzd} ({t.billing.currencyCode})
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                / {t.billing.annualDurationLabel}
              </span>
            </div>

            <ul className="mt-5 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{t.billing.featureAllModules}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{t.billing.featureReportsExport}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{t.billing.featureSupport}</span>
              </li>
              <li className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-300">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{t.billing.referralBonusAnnual}</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={billingBusy}
            onClick={() => void handleSubscribe('annual')}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
          >
            <CreditCard className="h-4 w-4" />
            <span>{billingBusy ? t.billing.paymentVerifying : t.billing.annualBtn}</span>
          </button>
        </article>
      </div>

      {/* Subscription History Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          {t.billing.historyTitle}
        </h2>
        {subscriptionHistory.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{t.billing.statusNone}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pe-4 text-start font-semibold">{t.billing.planLabel}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.billing.currencyCode}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.common.status}</th>
                  <th className="py-2.5 px-4 text-start font-semibold">
                    {t.billing.startDateLabel}
                  </th>
                  <th className="py-2.5 px-4 text-start font-semibold">{t.billing.endDateLabel}</th>
                  <th className="py-2.5 ps-4 text-start font-semibold">
                    {t.billing.paymentIdLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {subscriptionHistory.map((sub) => {
                  const isSubExpired = isSubscriptionExpired(sub);
                  return (
                    <tr key={sub.id}>
                      <td className="py-3 pe-4 font-bold text-slate-900 dark:text-white">
                        {sub.plan === 'annual' ? t.billing.annualTitle : t.billing.monthlyTitle}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                        {formatNumber(sub.price, 0)} {sub.currency}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            isSubExpired
                              ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {isSubExpired ? t.billing.statusExpired : t.billing.statusActive}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-300">
                        {formatDate(sub.startDate)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-300">
                        {formatDate(sub.endDate)}
                      </td>
                      <td
                        dir="ltr"
                        className="py-3 ps-4 font-mono-tabular text-slate-500 dark:text-slate-400"
                      >
                        {sub.paymentId}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
