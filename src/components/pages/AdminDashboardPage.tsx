import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { EmptyState, PageHeader } from '../ui/Primitives';
import { isSubscriptionExpired } from '../../utils/subscriptionLogic';

type ExplorerTab = 'subscriptions' | 'referrals' | 'wallets' | 'users';

export function AdminDashboardPage() {
  const { t, formatDate, formatNumber } = useI18n();
  const {
    authMode,
    authReady,
    currentUser,
    isPlatformAdmin,
    adminOverview,
    billingBusy,
    refreshAdminOverview,
    setActivePage,
  } = useApp();

  const [tab, setTab] = useState<ExplorerTab>('subscriptions');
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

  const metrics = useMemo(() => {
    const activeSubs = adminOverview.subscriptions.filter((s) => !isSubscriptionExpired(s)).length;
    const expiredSubs = adminOverview.subscriptions.filter((s) => isSubscriptionExpired(s)).length;
    const totalRevenue = adminOverview.subscriptions.reduce((sum, s) => sum + Number(s.price || 0), 0);
    const pendingWithdrawals = adminOverview.withdrawals.filter((w) => w.status === 'pending').length;
    const totalCommissions = adminOverview.wallets.reduce(
      (sum, w) => sum + Number(w.totalEarned || 0),
      0
    );
    return {
      totalUsers: adminOverview.users.length,
      activeSubs,
      expiredSubs,
      totalRevenue,
      pendingWithdrawals,
      totalCommissions,
    };
  }, [adminOverview]);

  if (!isPlatformAdmin) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        <ShieldAlert className="mx-auto mb-2 h-6 w-6" />
        {t.common.noData}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.adminConsole.dashboardTitle}
        subtitle={t.adminConsole.dashboardSubtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActivePage('withdrawals')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
            >
              <span>{t.adminConsole.withdrawalsTitle}</span>
              <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono-tabular text-[11px]">
                {formatNumber(metrics.pendingWithdrawals, 0)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void refreshAdminOverview()}
              disabled={billingBusy || !canQueryAdmin}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${billingBusy ? 'animate-spin' : ''}`} />
              <span>{t.adminConsole.refreshData}</span>
            </button>
          </div>
        }
      />

      {/* 6-Card Executive Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.adminConsole.totalUsers}</span>
            <Users className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatNumber(metrics.totalUsers, 0)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.adminConsole.activeSubs}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {formatNumber(metrics.activeSubs, 0)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.adminConsole.expiredSubs}</span>
            <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-red-700 dark:text-red-400">
            {formatNumber(metrics.expiredSubs, 0)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.adminConsole.totalRevenue}</span>
            <TrendingUp className="h-4 w-4 text-blue-800 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatNumber(metrics.totalRevenue, 0)}{' '}
            <span className="text-sm font-bold text-slate-500">{t.billing.currencyDzd}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.adminConsole.pendingWithdrawals}</span>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-amber-700 dark:text-amber-300">
            {formatNumber(metrics.pendingWithdrawals, 0)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{t.adminConsole.totalCommissions}</span>
            <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatNumber(metrics.totalCommissions, 0)}{' '}
            <span className="text-sm font-bold text-slate-500">{t.billing.currencyDzd}</span>
          </div>
        </div>
      </div>

      {/* Collection Explorer Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'subscriptions', label: t.adminConsole.recentSubsTitle, icon: CreditCard },
            { id: 'referrals', label: t.adminConsole.recentReferralsTitle, icon: Users },
            { id: 'wallets', label: t.adminConsole.walletsTitle, icon: Coins },
            { id: 'users', label: t.adminConsole.totalUsers, icon: Users },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-900 text-white dark:bg-blue-600'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Explorer Table Container */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        {tab === 'subscriptions' &&
          (adminOverview.subscriptions.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pe-4 text-start font-semibold">User ID</th>
                    <th className="py-2.5 px-4 text-start font-semibold">{t.billing.planLabel}</th>
                    <th className="py-2.5 px-4 text-start font-semibold">
                      {t.billing.currencyCode}
                    </th>
                    <th className="py-2.5 px-4 text-start font-semibold">{t.common.status}</th>
                    <th className="py-2.5 px-4 text-start font-semibold">
                      {t.billing.endDateLabel}
                    </th>
                    <th className="py-2.5 ps-4 text-start font-semibold">
                      {t.billing.paymentIdLabel}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminOverview.subscriptions.map((sub) => {
                    const exp = isSubscriptionExpired(sub);
                    return (
                      <tr key={sub.id}>
                        <td
                          dir="ltr"
                          className="py-3 pe-4 font-mono-tabular text-slate-700 dark:text-slate-300"
                        >
                          {sub.userId}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                          {sub.plan === 'annual' ? t.billing.annualTitle : t.billing.monthlyTitle}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular font-semibold">
                          {formatNumber(sub.price, 0)} {sub.currency}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              exp
                                ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            {exp ? t.billing.statusExpired : t.billing.statusActive}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular">{formatDate(sub.endDate)}</td>
                        <td dir="ltr" className="py-3 ps-4 font-mono-tabular text-slate-500">
                          {sub.paymentId}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'referrals' &&
          (adminOverview.referrals.length === 0 ? (
            <EmptyState title={t.referral.noReferrals} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pe-4 text-start font-semibold">Referrer ID</th>
                    <th className="py-2.5 px-4 text-start font-semibold">
                      {t.referral.referredUserLabel}
                    </th>
                    <th className="py-2.5 px-4 text-start font-semibold">{t.common.status}</th>
                    <th className="py-2.5 px-4 text-start font-semibold">
                      {t.referral.commissionLabel}
                    </th>
                    <th className="py-2.5 ps-4 text-start font-semibold">{t.common.date}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminOverview.referrals.map((r) => (
                    <tr key={r.id}>
                      <td dir="ltr" className="py-3 pe-4 font-mono-tabular text-slate-600">
                        {r.referrerId}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {r.referredName} ({r.referredEmail})
                      </td>
                      <td className="py-3 px-4">
                        {r.status === 'subscribed'
                          ? t.referral.statusSubscribed
                          : t.referral.statusRegistered}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                        {formatNumber(r.commissionAmount, 0)} {t.billing.currencyDzd}
                      </td>
                      <td className="py-3 ps-4 font-mono-tabular text-slate-500">
                        {formatDate(r.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'wallets' &&
          (adminOverview.wallets.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pe-4 text-start font-semibold">User ID</th>
                    <th className="py-2.5 px-4 text-start font-semibold">
                      {t.referral.balanceLabel}
                    </th>
                    <th className="py-2.5 px-4 text-start font-semibold">
                      {t.referral.earnedLabel}
                    </th>
                    <th className="py-2.5 ps-4 text-start font-semibold">
                      {t.referral.withdrawnLabel}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminOverview.wallets.map((w) => (
                    <tr key={w.userId}>
                      <td dir="ltr" className="py-3 pe-4 font-mono-tabular text-slate-700">
                        {w.userId}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900 dark:text-white">
                        {formatNumber(w.balance, 0)} {w.currency}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-emerald-700 dark:text-emerald-400">
                        {formatNumber(w.totalEarned, 0)} {w.currency}
                      </td>
                      <td className="py-3 ps-4 font-mono-tabular text-slate-600 dark:text-slate-300">
                        {formatNumber(w.totalWithdrawn, 0)} {w.currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'users' &&
          (adminOverview.users.length === 0 ? (
            <EmptyState title={t.common.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pe-4 text-start font-semibold">UID</th>
                    <th className="py-2.5 px-4 text-start font-semibold">{t.auth.fullNameLabel}</th>
                    <th className="py-2.5 px-4 text-start font-semibold">{t.auth.roleLabel}</th>
                    <th className="py-2.5 ps-4 text-start font-semibold">{t.common.date}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminOverview.users.map((u) => (
                    <tr key={u.uid}>
                      <td dir="ltr" className="py-3 pe-4 font-mono-tabular text-slate-600">
                        {u.uid}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {u.displayName}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                        {u.role}
                      </td>
                      <td className="py-3 ps-4 font-mono-tabular text-slate-500">
                        {formatDate(u.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>
    </div>
  );
}
