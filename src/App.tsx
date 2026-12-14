import React from 'react';
import { AlertTriangle, Lock, RefreshCw } from 'lucide-react';
import { I18nProvider, useI18n } from './i18n';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './components/LandingPage';
import { LoginPage } from './components/LoginPage';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './components/pages/DashboardPage';
import { TimetablePage } from './components/pages/TimetablePage';
import { StudentsPage } from './components/pages/StudentsPage';
import { AttendancePage } from './components/pages/AttendancePage';
import { AssignmentsPage } from './components/pages/AssignmentsPage';
import { CalendarPage } from './components/pages/CalendarPage';
import { TasksPage } from './components/pages/TasksPage';
import { AnnouncementsPage } from './components/pages/AnnouncementsPage';
import { FilesPage } from './components/pages/FilesPage';
import { ReportsPage } from './components/pages/ReportsPage';
import { SettingsPage } from './components/pages/SettingsPage';
import { SubscriptionsPage } from './components/pages/SubscriptionsPage';
import { CommissionPage } from './components/pages/CommissionPage';
import { WithdrawalsAdminPage } from './components/pages/WithdrawalsAdminPage';
import { AdminDashboardPage } from './components/pages/AdminDashboardPage';
import { hasPaidModuleAccess, isSubscriptionExpired } from './utils/subscriptionLogic';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center dark:bg-slate-950">
          <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 dark:border-red-900 dark:bg-slate-900">
            <h1 className="text-base font-bold text-red-700 dark:text-red-400">
              حدث خطأ غير متوقع / Unexpected Error
            </h1>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              إعادة التحميل / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRouter() {
  const { t, formatDate } = useI18n();
  const {
    viewMode,
    activePage,
    setActivePage,
    currentUser,
    authMode,
    authReady,
    isPlatformAdmin,
    currentSubscription,
    subscriptionLoadState,
    billingBusy,
    billingError,
    refreshBillingAndCommission,
  } = useApp();

  if (viewMode === 'landing') {
    return <LandingPage />;
  }

  if (!authReady) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center dark:bg-slate-950"
      >
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-blue-900 border-t-transparent dark:border-blue-400" />
          <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">
            جاري التحقق من الجلسة...
          </p>
        </div>
      </div>
    );
  }

  if (
    viewMode === 'login' ||
    !currentUser ||
    (authMode === 'firebase' && !currentUser.emailVerified)
  ) {
    return <LoginPage />;
  }

  const canAccessPage = hasPaidModuleAccess({
    page: activePage,
    authMode,
    isAdmin: isPlatformAdmin,
    userRole: currentUser.role,
    subscriptionLoadState,
    subscription: currentSubscription,
  });

  const renderPageContent = () => {
    if (!canAccessPage) {
      const expired = currentSubscription ? isSubscriptionExpired(currentSubscription) : false;
      return (
        <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">
            {t.billing.gateTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {expired ? t.billing.gateExpiredDesc : t.billing.gateNoneDesc}
          </p>
          {expired && currentSubscription && (
            <p className="mt-2 font-mono-tabular text-xs font-semibold text-red-700 dark:text-red-300">
              {t.billing.endDateLabel}: {formatDate(currentSubscription.endDate)}
            </p>
          )}
          <button
            type="button"
            onClick={() => setActivePage('subscriptions')}
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-blue-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
          >
            {t.billing.gateRenewBtn}
          </button>
        </div>
      );
    }

    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'timetable':
        return <TimetablePage />;
      case 'students':
        return <StudentsPage />;
      case 'attendance':
        return <AttendancePage />;
      case 'assignments':
        return <AssignmentsPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'tasks':
        return <TasksPage />;
      case 'announcements':
        return <AnnouncementsPage />;
      case 'files':
        return <FilesPage />;
      case 'reports':
        return <ReportsPage />;
      case 'subscriptions':
        return <SubscriptionsPage />;
      case 'commission':
        return <CommissionPage />;
      case 'withdrawals':
        return <WithdrawalsAdminPage />;
      case 'adminDashboard':
        return <AdminDashboardPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  const renderPage = () => {
    const showBillingLoadError =
      subscriptionLoadState === 'error' &&
      Boolean(billingError) &&
      activePage !== 'subscriptions';

    if (!showBillingLoadError) {
      return renderPageContent();
    }

    return (
      <div className="space-y-5">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <p className="font-bold">{t.billing.loadErrorTitle}</p>
              <p className="mt-0.5 leading-relaxed opacity-90">{billingError}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={billingBusy}
            onClick={() => void refreshBillingAndCommission()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${billingBusy ? 'animate-spin' : ''}`} />
            <span>{t.billing.retryBtn}</span>
          </button>
        </div>
        {renderPageContent()}
      </div>
    );
  };

  return <AppShell>{renderPage()}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <AppProvider>
          <AppRouter />
        </AppProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}
