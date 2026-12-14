import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  User,
  UserPlus,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useApp } from '../context/AppContext';
import { LanguageSwitcher } from './ui/Primitives';
import { GoogleSignInButton } from './ui/GoogleSignInButton';
import type { UserRole } from '../types/edu';

export function LoginPage() {
  const { t, meta } = useI18n();
  const {
    setViewMode,
    pendingVerificationEmail,
    pendingVerificationReason,
    loginWithEmail,
    registerAccount,
    resendVerificationEmail,
    checkEmailVerification,
    cancelPendingVerification,
    loginWithGoogle,
    requestPasswordReset,
    pushToast,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('parent');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const BackIcon = meta.dir === 'rtl' ? ArrowRight : ArrowLeft;
  const effectiveMode = pendingVerificationEmail ? 'verify' : mode;

  const mapAuthError = (code?: string, fallback?: string): string => {
    switch (code) {
      case 'auth/email-already-in-use':
        return t.auth.emailInUse;
      case 'auth/weak-password':
        return t.auth.weakPassword;
      case 'auth/operation-not-allowed':
      case 'auth/admin-restricted-operation':
        return t.auth.emailAuthDisabled;
      case 'auth/email-not-verified':
        return t.auth.emailNotVerified;
      case 'auth/too-many-requests':
        return t.auth.tooManyRequests;
      default:
        return fallback || t.auth.invalidCredentials;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim() || !email.includes('@')) {
      setError(t.auth.emailRequired);
      return;
    }
    if (password.length < 6) {
      setError(t.auth.passwordRequired);
      return;
    }
    setSubmitting(true);
    const res = await loginWithEmail(email, password);
    setSubmitting(false);
    if (!res.ok) {
      if (res.needsVerification) {
        setError(t.auth.emailNotVerified);
      } else {
        setError(mapAuthError(res.code, t.auth.invalidCredentials));
      }
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!regName.trim()) {
      setError(t.common.errorRequired);
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setError(t.auth.emailRequired);
      return;
    }
    if (regPassword.length < 6) {
      setError(t.auth.passwordRequired);
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError(t.auth.passwordMismatch);
      return;
    }

    const safeSignupRole: UserRole =
      regRole === 'teacher' || regRole === 'admin' || regRole === 'parent' ? regRole : 'parent';
    setSubmitting(true);
    const res = await registerAccount(regName, regEmail, regPassword, safeSignupRole);
    setSubmitting(false);
    if (res.ok) {
      if (res.verificationSent) {
        setInfo(t.auth.verificationSentDesc);
        pushToast(t.auth.verificationSentDesc, 'info');
      } else {
        setError(
          res.verificationErrorCode
            ? mapAuthError(res.verificationErrorCode, t.auth.verificationSendFailed)
            : t.auth.verificationSendFailed
        );
      }
    } else {
      setError(mapAuthError(res.code, res.error));
    }
  };

  const handleCheckVerified = async () => {
    setError('');
    setInfo('');
    setSubmitting(true);
    const res = await checkEmailVerification();
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || t.common.errorGeneric);
      return;
    }
    if (!res.verified) {
      setError(t.auth.notVerifiedYet);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    setInfo('');
    setSubmitting(true);
    const res = await resendVerificationEmail();
    setSubmitting(false);
    if (res.ok) {
      if (!res.alreadyVerified) {
        setInfo(t.auth.verificationResent);
        pushToast(t.auth.verificationResent, 'info');
      }
    } else {
      setError(mapAuthError(res.code, res.error || t.common.errorGeneric));
    }
  };

  const handleGoogle = async () => {
    setError('');
    setSubmitting(true);
    const res = await loginWithGoogle();
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || t.common.errorGeneric);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !email.includes('@')) {
      setError(t.auth.emailRequired);
      return;
    }
    setSubmitting(true);
    const res = await requestPasswordReset(email);
    setSubmitting(false);
    if (res.ok) {
      setInfo(t.auth.resetSent);
      pushToast(t.auth.resetSent, 'info');
    } else {
      setError(res.error || t.common.errorGeneric);
    }
  };

  const demoRoles: { role: UserRole; label: string; emailHint: string }[] = [
    { role: 'director', label: t.roles.director, emailHint: 'directeur@lycee-ennour.edu' },
    { role: 'teacher', label: t.roles.teacher, emailHint: 'a.mansouri@lycee-ennour.edu' },
    { role: 'admin', label: t.roles.admin, emailHint: 'secretariat@lycee-ennour.edu' },
    { role: 'parent', label: t.roles.parent, emailHint: 't.haddad@famille.edu' },
  ];

  const headingTitle =
    effectiveMode === 'verify'
      ? t.auth.verificationSentTitle
      : effectiveMode === 'register'
        ? t.auth.createAccountTitle
        : effectiveMode === 'reset'
          ? t.auth.resetTitle
          : t.auth.title;

  const headingSubtitle =
    effectiveMode === 'verify'
      ? pendingVerificationReason === 'login'
        ? t.auth.emailNotVerified
        : t.auth.verificationSentDesc
      : effectiveMode === 'register'
        ? t.auth.createAccountSubtitle
        : effectiveMode === 'reset'
          ? t.auth.resetDesc
          : t.auth.subtitle;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 pb-8">
        <button
          type="button"
          onClick={() => setViewMode('landing')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-900 dark:text-slate-300 dark:hover:text-blue-300 cursor-pointer"
        >
          <BackIcon className="h-4 w-4" />
          <span>{t.auth.backToHome}</span>
        </button>
        <LanguageSwitcher compact />
      </div>

      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-12">
        {/* Main Auth Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-blue-800 dark:text-blue-400">
            {t.brand.name} · {t.brand.subtitle}
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-950 dark:text-white">{headingTitle}</h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{headingSubtitle}</p>

          {effectiveMode === 'verify' ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
                <div className="flex items-center gap-2 text-sm font-bold text-blue-900 dark:text-blue-300">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span dir="ltr" className="font-mono-tabular">
                    {pendingVerificationEmail}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {t.auth.checkSpamHint}
                </p>
              </div>

              {error && error !== headingSubtitle && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}
              {info && info !== headingSubtitle && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {info}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCheckVerified}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.auth.checkVerifiedBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>{t.auth.resendVerificationBtn}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  void cancelPendingVerification();
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
                className="text-xs font-semibold text-slate-600 hover:text-blue-800 hover:underline dark:text-slate-400 cursor-pointer"
              >
                {t.auth.backToLogin}
              </button>
            </div>
          ) : effectiveMode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t.auth.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pe-3.5 ps-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setInfo('');
                    }}
                    className="text-xs font-semibold text-blue-800 hover:underline dark:text-blue-400 cursor-pointer"
                  >
                    {t.auth.forgotPassword}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pe-3.5 ps-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-blue-900 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors cursor-pointer"
                >
                  {submitting ? t.common.loading : t.auth.signInBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setInfo('');
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-900/30 bg-blue-50/70 py-2.5 text-sm font-bold text-blue-900 hover:bg-blue-100/80 dark:border-blue-500/40 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950 transition-colors cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{t.auth.createAccountBtn}</span>
                </button>
              </div>

              <div className="relative my-4 flex items-center justify-center">
                <div className="h-px w-full bg-slate-200 dark:bg-slate-800" />
              </div>

              <GoogleSignInButton
                label={t.auth.googleSignInBtn}
                onClick={handleGoogle}
                disabled={submitting}
                className="w-full"
              />
            </form>
          ) : effectiveMode === 'register' ? (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reg-fullname"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t.auth.fullNameLabel}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    id="reg-fullname"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pe-3.5 ps-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pe-3.5 ps-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-role"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.auth.roleLabel}
                  </label>
                  <select
                    id="reg-role"
                    value={regRole}
                    onChange={(e) => {
                      const val = e.target.value as UserRole;
                      if (val === 'teacher' || val === 'admin' || val === 'parent') {
                        setRegRole(val);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="director" disabled>
                      {t.auth.roleDirectorHint}
                    </option>
                    <option value="teacher">{t.roles.teacher}</option>
                    <option value="admin">{t.roles.admin}</option>
                    <option value="parent">{t.roles.parent}</option>
                  </select>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {t.auth.roleSignupHint}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                    <input
                      id="reg-password"
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pe-3.5 ps-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.auth.confirmPasswordLabel}
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                    <input
                      id="reg-confirm-password"
                      type="password"
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pe-3.5 ps-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{submitting ? t.common.loading : t.auth.createAccountBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfo('');
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.auth.backToLogin}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t.auth.emailLabel}
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 start-3" />
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pe-3.5 ps-10 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>
              )}
              {info && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {info}
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
                >
                  {t.auth.sendResetBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfo('');
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.auth.backToLogin}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Role Overview Panel (display-only) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            {t.auth.instantDemoTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {t.auth.instantDemoSubtitle}
          </p>

          <div className="mt-5 space-y-2.5">
            {demoRoles.map((item) => (
              <div
                key={item.role}
                className="flex w-full flex-col items-start rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-start dark:border-slate-800 dark:bg-slate-950/60"
              >
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {item.label}
                </span>
                <span
                  dir="ltr"
                  className="mt-0.5 font-mono-tabular text-xs text-slate-500 dark:text-slate-400"
                >
                  {item.emailHint}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
