import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { useI18n } from '../i18n';
import type {
  Announcement,
  Assignment,
  AttendanceRecord,
  AttendanceStatus,
  CalendarEvent,
  Classroom,
  DemoRequest,
  DocumentFile,
  EduDatabaseState,
  GradeEntry,
  Institution,
  MessageItem,
  NotificationItem,
  PageId,
  PayoutMethod,
  ReferralRecord,
  SessionSlot,
  StreamTrack,
  Student,
  Subject,
  SubscriptionPlan,
  SubscriptionRecord,
  TaskItem,
  TaskStatus,
  UserProfile,
  UserRole,
  WalletRecord,
  WithdrawalRecord,
} from '../types/edu';
import { getScopedStateForUser } from '../utils/eduLogic';
import {
  extractReferralCodeFromSearch,
  isPlatformAdminEmail,
  type SubscriptionLoadState,
} from '../utils/subscriptionLogic';
import {
  activateSubscriptionAndCreditReferrer,
  clearPendingChargilyCheckout,
  createChargilyCheckoutSession,
  decideAdminWithdrawalRequest,
  ensureWalletAndReferralOnLogin,
  fetchChargilyConfig,
  loadAdminCloudOverview,
  loadPendingChargilyCheckout,
  loadUserCommissionWorkspace,
  loadUserSubscriptions,
  savePendingChargilyCheckout,
  savePendingReferralCode,
  submitUserWithdrawalRequest,
  verifyChargilyCheckoutSession,
  type AdminCloudOverview,
} from '../services/subscriptionStore';
import {
  loadCloudAcademicCatalog,
  loadLocalState,
  removeCloudClassroom,
  removeCloudStream,
  removeCloudSubject,
  saveCloudClassroom,
  saveCloudInstitution,
  saveCloudStream,
  saveCloudSubject,
  saveCloudUserVerificationStatus,
  saveLocalState,
} from '../services/dataStore';
import {
  auth,
  clearAuthTokenCache,
  clearGmailAccessToken,
  connectGoogleGmailFirebase,
  ensureVerifiedIdToken,
  formatCloudAuthOrFirestoreError,
  getCachedGmailEmail,
  getGmailAccessToken,
  isGmailConnectFlowActive,
  registerWithEmailFirebase,
  reloadCurrentUserFirebase,
  resendEmailVerificationFirebase,
  sendResetEmailFirebase,
  signInWithEmailFirebase,
  signInWithGoogleFirebase,
  signOutFirebase,
  testFirestoreConnection,
} from '../services/firebase';

export type AppViewMode = 'landing' | 'login' | 'app';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  viewMode: AppViewMode;
  setViewMode: (mode: AppViewMode) => void;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currentUser: UserProfile | null;
  authMode: 'demo' | 'firebase';
  authReady: boolean;
  firebaseConnected: boolean;
  pendingVerificationEmail: string | null;
  pendingVerificationReason: 'signup' | 'login' | null;
  fullState: EduDatabaseState;
  scopedState: EduDatabaseState;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Auth Actions
  loginWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; code?: string; needsVerification?: boolean }>;
  registerAccount: (
    fullName: string,
    email: string,
    password: string,
    role: UserRole
  ) => Promise<{
    ok: boolean;
    error?: string;
    code?: string;
    needsVerification?: boolean;
    verificationSent?: boolean;
    verificationErrorCode?: string;
  }>;
  resendVerificationEmail: () => Promise<{
    ok: boolean;
    alreadyVerified?: boolean;
    code?: string;
    error?: string;
  }>;
  checkEmailVerification: () => Promise<{ ok: boolean; verified: boolean; error?: string }>;
  cancelPendingVerification: () => Promise<void>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  gmailAccessToken: string | null;
  gmailEmail: string | null;
  gmailConnected: boolean;
  connectGmail: () => Promise<{ ok: boolean; email?: string | null; error?: string }>;
  disconnectGmail: () => void;
  clearGmailToken: () => void;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  submitDemoRequest: (req: Omit<DemoRequest, 'id' | 'createdAt'>) => void;

  // Domain CRUD Actions
  addSession: (slot: Omit<SessionSlot, 'id'>) => void;
  updateSession: (slot: SessionSlot) => void;
  deleteSession: (id: string) => void;

  addStudent: (student: Omit<Student, 'id'>) => void;
  updateStudent: (student: Student) => void;
  importStudents: (students: Omit<Student, 'id'>[]) => void;
  deleteStudent: (id: string) => void;
  addClassroom: (classroom: Omit<Classroom, 'id'>) => void;
  updateClassroom: (classroom: Classroom) => void;
  deleteClassroom: (id: string) => void;
  addStream: (stream: Omit<StreamTrack, 'id'>) => void;
  updateStream: (stream: StreamTrack) => void;
  deleteStream: (id: string) => void;
  addSubject: (subject: Omit<Subject, 'id'>) => void;
  updateSubject: (subject: Subject) => void;
  deleteSubject: (id: string) => void;

  setStudentAttendance: (
    studentId: string,
    classId: string,
    date: string,
    status: AttendanceStatus,
    note?: string
  ) => void;
  markClassAttendance: (classId: string, date: string, status: AttendanceStatus) => void;
  notifyParentAbsence: (student: Student) => void;

  addAssignment: (assignment: Omit<Assignment, 'id' | 'createdAt'>) => void;
  updateAssignmentStatus: (id: string, status: Assignment['status']) => void;
  deleteAssignment: (id: string) => void;
  addGrade: (grade: Omit<GradeEntry, 'id'>) => void;
  deleteGrade: (id: string) => void;

  addCalendarEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  deleteCalendarEvent: (id: string) => void;

  addTask: (task: Omit<TaskItem, 'id'>) => void;
  updateTaskStatus: (id: string, status: TaskStatus) => void;
  deleteTask: (id: string) => void;

  addAnnouncement: (ann: Omit<Announcement, 'id' | 'createdAt'>) => void;
  deleteAnnouncement: (id: string) => void;
  sendMessage: (msg: Omit<MessageItem, 'id' | 'createdAt' | 'read'>) => void;
  markMessageRead: (id: string) => void;

  addDocumentFile: (file: Omit<DocumentFile, 'id' | 'uploadedAt'>) => void;
  deleteDocumentFile: (id: string) => void;

  markAllNotificationsRead: () => void;
  updateInstitution: (institution: Institution) => void;
  addStaffMember: (user: Omit<UserProfile, 'id'>) => void;
  updateStaffMember: (user: UserProfile) => void;
  deleteStaffMember: (id: string) => void;

  // Subscriptions, Referrals, Wallets, Withdrawals & Admin Console
  isPlatformAdmin: boolean;
  chargilyConfigured: boolean;
  chargilyMode: 'test' | 'live';
  currentSubscription: SubscriptionRecord | null;
  subscriptionHistory: SubscriptionRecord[];
  wallet: WalletRecord | null;
  myReferrals: ReferralRecord[];
  myWithdrawals: WithdrawalRecord[];
  adminOverview: AdminCloudOverview;
  subscriptionLoadState: SubscriptionLoadState;
  billingBusy: boolean;
  billingError: string | null;
  startChargilySubscription: (
    plan: SubscriptionPlan
  ) => Promise<{ ok: boolean; code?: string; error?: string }>;
  refreshBillingAndCommission: () => Promise<{ ok: boolean; error?: string }>;
  requestWithdrawal: (params: {
    amount: number;
    payoutMethod: PayoutMethod;
    accountDetails: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  refreshAdminOverview: () => Promise<void>;
  reviewWithdrawal: (params: {
    withdrawal: WithdrawalRecord;
    decision: 'approved' | 'rejected';
    adminNote: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_STORAGE_KEY = 'edu_organize_theme';
const SIGNUP_PROFILES_KEY = 'edu_organize_signup_profiles_v1';

type PublicSignupRole = 'teacher' | 'admin' | 'parent';

function normalizePublicSignupRole(role: unknown): PublicSignupRole {
  return role === 'teacher' || role === 'admin' || role === 'parent' ? role : 'parent';
}

interface SavedSignupProfile {
  fullName: string;
  email: string;
  role?: PublicSignupRole;
  emailVerified?: boolean;
}

function saveSignupProfile(keys: string[], profile: SavedSignupProfile): void {
  try {
    const raw = localStorage.getItem(SIGNUP_PROFILES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SavedSignupProfile>) : {};
    for (const key of keys) {
      if (key) map[key] = profile;
    }
    localStorage.setItem(SIGNUP_PROFILES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function loadSignupProfile(uidKey: string, emailKey: string): SavedSignupProfile | null {
  try {
    const raw = localStorage.getItem(SIGNUP_PROFILES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SavedSignupProfile>;
    return map[uidKey] ?? map[emailKey.toLowerCase()] ?? null;
  } catch {
    return null;
  }
}

function mergeById<T extends { id: string }>(localItems: T[], cloudItems: T[]): T[] {
  if (cloudItems.length === 0) return localItems;
  const merged = new Map(localItems.map((item) => [item.id, item]));
  for (const item of cloudItems) {
    merged.set(item.id, item);
  }
  return Array.from(merged.values());
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [fullState, setFullState] = useState<EduDatabaseState>(() => loadLocalState());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [viewMode, setViewMode] = useState<AppViewMode>('landing');

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const { lang } = useI18n();
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [authMode] = useState<'demo' | 'firebase'>('firebase');
  const [authReady, setAuthReady] = useState<boolean>(() => !auth);
  const [firebaseConnected, setFirebaseConnected] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [pendingVerificationReason, setPendingVerificationReason] = useState<'signup' | 'login' | null>(
    null
  );
  // Strict in-memory Gmail OAuth session (never persisted in localStorage/sessionStorage)
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(() => getGmailAccessToken());
  const [gmailEmail, setGmailEmail] = useState<string | null>(() => getCachedGmailEmail());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [chargilyConfigured, setChargilyConfigured] = useState(false);
  const [chargilyMode, setChargilyMode] = useState<'test' | 'live'>('test');
  const [currentSubscription, setCurrentSubscription] = useState<SubscriptionRecord | null>(null);
  const [subscriptionHistory, setSubscriptionHistory] = useState<SubscriptionRecord[]>([]);
  const [wallet, setWallet] = useState<WalletRecord | null>(null);
  const [myReferrals, setMyReferrals] = useState<ReferralRecord[]>([]);
  const [myWithdrawals, setMyWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [adminOverview, setAdminOverview] = useState<AdminCloudOverview>({
    users: [],
    subscriptions: [],
    referrals: [],
    wallets: [],
    withdrawals: [],
  });
  const [subscriptionLoadState, setSubscriptionLoadState] =
    useState<SubscriptionLoadState>('idle');
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

  // Persist state locally so reloads preserve edits cleanly
  useEffect(() => {
    saveLocalState(fullState);
  }, [fullState]);

  // Apply Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const cloudSyncInFlightRef = useRef<string | null>(null);
  const cloudSyncedUidRef = useRef<string | null>(null);
  const billingRefreshPromiseRef = useRef<Promise<{ ok: boolean; error?: string }> | null>(null);

  const hydrateVerifiedFirebaseUser = useCallback(
    (fbUser: {
      uid: string;
      email: string | null;
      emailVerified?: boolean;
      displayName: string | null;
      photoURL: string | null;
    }) => {
      const email = fbUser.email || '';
      const normalizedEmail = email.toLowerCase();
      const savedProfile = loadSignupProfile(fbUser.uid, email);
      const displayName =
        fbUser.displayName || savedProfile?.fullName || email.split('@')[0] || 'مستخدم المؤسسة';
      const fallbackRole: UserRole = isPlatformAdminEmail(normalizedEmail)
        ? 'director'
        : normalizePublicSignupRole(savedProfile?.role);
      const verified = Boolean(fbUser.emailVerified);

      saveSignupProfile([fbUser.uid, normalizedEmail], {
        fullName: displayName,
        email: normalizedEmail,
        role: isPlatformAdminEmail(normalizedEmail) ? undefined : normalizePublicSignupRole(savedProfile?.role),
        emailVerified: verified,
      });

      setPendingVerificationEmail(null);
      setPendingVerificationReason(null);
      setCurrentUser((prev) => {
        const preservedRole =
          prev && prev.uid === fbUser.uid ? prev.role : fallbackRole;
        if (
          prev &&
          prev.uid === fbUser.uid &&
          prev.role === preservedRole &&
          prev.name === displayName &&
          prev.emailVerified === verified
        ) {
          return prev;
        }
        return {
          id: fbUser.uid,
          uid: fbUser.uid,
          name: displayName,
          nameFr: displayName,
          email,
          emailVerified: verified,
          role: preservedRole,
          phone: '+213 550 00 00 00',
          avatarUrl: fbUser.photoURL || undefined,
        };
      });
      setViewMode('app');

      if (verified) {
        if (
          cloudSyncedUidRef.current === fbUser.uid ||
          cloudSyncInFlightRef.current === fbUser.uid
        ) {
          return;
        }
        cloudSyncInFlightRef.current = fbUser.uid;
        setSubscriptionLoadState('loading');
        setBillingError(null);
        let syncPromise: Promise<{ ok: boolean; error?: string }> | null = null;
        syncPromise = (async (): Promise<{ ok: boolean; error?: string }> => {
          try {
            const tokenReady = await ensureVerifiedIdToken(true);
            if (!tokenReady || auth?.currentUser?.uid !== fbUser.uid) {
              setSubscriptionLoadState('error');
              const msg =
                'تعذر تحديث رمز مصادقة Firebase بعد اكتمال تسجيل الدخول. يرجى إعادة المحاولة.';
              setBillingError(msg);
              return { ok: false, error: msg };
            }

            void testFirestoreConnection().then((ok) => setFirebaseConnected(ok));

            const authoritativeRole = await saveCloudUserVerificationStatus({
              uid: fbUser.uid,
              email,
              displayName,
              role: fallbackRole,
              emailVerified: true,
            });
            setCurrentUser((prev) =>
              prev && prev.uid === fbUser.uid ? { ...prev, role: authoritativeRole } : prev
            );

            const catalog = await loadCloudAcademicCatalog(fbUser.uid).catch(() => null);
            if (catalog) {
              setFullState((prev) => ({
                ...prev,
                classrooms: mergeById(prev.classrooms, catalog.classrooms),
                streams: mergeById(prev.streams, catalog.streams),
                subjects: mergeById(prev.subjects, catalog.subjects),
              }));
            }

            await ensureWalletAndReferralOnLogin({
              uid: fbUser.uid,
              email,
              displayName,
            });
            const [subRes, commRes] = await Promise.all([
              loadUserSubscriptions(fbUser.uid),
              loadUserCommissionWorkspace(fbUser.uid),
            ]);
            setCurrentSubscription(subRes.latest);
            setSubscriptionHistory(subRes.history);
            setWallet(commRes.wallet);
            setMyReferrals(commRes.referrals);
            setMyWithdrawals(commRes.withdrawals);
            setBillingError(null);
            setSubscriptionLoadState('loaded');
            cloudSyncedUidRef.current = fbUser.uid;
            return { ok: true };
          } catch (err) {
            const msg = formatCloudAuthOrFirestoreError(err);
            setBillingError(msg);
            setSubscriptionLoadState('error');
            return { ok: false, error: msg };
          } finally {
            if (cloudSyncInFlightRef.current === fbUser.uid) {
              cloudSyncInFlightRef.current = null;
            }
            if (billingRefreshPromiseRef.current === syncPromise) {
              billingRefreshPromiseRef.current = null;
            }
          }
        })();
        billingRefreshPromiseRef.current = syncPromise;
      }
    },
    []
  );

  // Startup Firebase auth listener (never touch Firestore before onAuthStateChanged & getIdToken(true) resolve)
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        if (isGmailConnectFlowActive()) {
          setGmailAccessToken(getGmailAccessToken());
          setGmailEmail(getCachedGmailEmail() ?? fbUser.email ?? null);
          setAuthReady(true);
          return;
        }
        const isPasswordProvider =
          fbUser.providerData?.some((provider) => provider.providerId === 'password') ?? false;
        void (async () => {
          try {
            if (isPasswordProvider && !fbUser.emailVerified) {
              try {
                const refreshed = await reloadCurrentUserFirebase();
                if (refreshed?.emailVerified) {
                  await ensureVerifiedIdToken(true);
                  hydrateVerifiedFirebaseUser(refreshed);
                  return;
                }
              } catch {
                // ignore reload network failure
              }
              setPendingVerificationEmail(fbUser.email || '');
              setPendingVerificationReason((prev) => prev ?? 'signup');
              setCurrentUser(null);
              setFirebaseConnected(false);
              setSubscriptionLoadState('idle');
              setViewMode((prev) => (prev === 'app' ? 'login' : prev));
              return;
            }

            await ensureVerifiedIdToken(true).catch(() => false);
            hydrateVerifiedFirebaseUser(fbUser);
          } finally {
            setAuthReady(true);
          }
        })();
      } else {
        clearGmailAccessToken();
        clearAuthTokenCache();
        setGmailAccessToken(null);
        setGmailEmail(null);
        cloudSyncedUidRef.current = null;
        cloudSyncInFlightRef.current = null;
        billingRefreshPromiseRef.current = null;
        setFirebaseConnected(false);
        setCurrentUser(null);
        setCurrentSubscription(null);
        setSubscriptionHistory([]);
        setWallet(null);
        setMyReferrals([]);
        setMyWithdrawals([]);
        setSubscriptionLoadState('idle');
        setBillingError(null);
        setViewMode((prev) => (prev === 'app' ? 'login' : prev));
        setAuthReady(true);
      }
    });
    return unsub;
  }, [hydrateVerifiedFirebaseUser]);

  // Auto-check email verification when user returns to browser tab
  useEffect(() => {
    if (!pendingVerificationEmail || !auth) return;
    const checkOnReturn = () => {
      if (document.visibilityState === 'hidden') return;
      void reloadCurrentUserFirebase()
        .then((updatedUser) => {
          if (updatedUser && updatedUser.emailVerified) {
            hydrateVerifiedFirebaseUser(updatedUser);
          }
        })
        .catch(() => {
          // ignore silent check errors
        });
    };
    window.addEventListener('focus', checkOnReturn);
    document.addEventListener('visibilitychange', checkOnReturn);
    return () => {
      window.removeEventListener('focus', checkOnReturn);
      document.removeEventListener('visibilitychange', checkOnReturn);
    };
  }, [pendingVerificationEmail, hydrateVerifiedFirebaseUser]);

  const { t } = useI18n();

  // Capture ?ref=<uid> referral parameter on mount
  useEffect(() => {
    const refCode = extractReferralCodeFromSearch(window.location.search);
    if (refCode) {
      savePendingReferralCode(refCode);
    }
  }, []);

  // Fetch Chargily status only after onAuthStateChanged (authReady) has settled
  useEffect(() => {
    if (!authReady) return;
    void fetchChargilyConfig().then((cfg) => {
      setChargilyConfigured(cfg.configured);
      setChargilyMode(cfg.mode);
    });
  }, [authReady, currentUser?.uid]);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const loginWithEmail = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; code?: string; needsVerification?: boolean }> => {
      const normalized = email.trim().toLowerCase();
      try {
        const cred = await signInWithEmailFirebase(normalized, password);
        if (!cred.user.emailVerified) {
          setCurrentUser(null);
          setPendingVerificationEmail(cred.user.email || normalized);
          setPendingVerificationReason('login');
          return { ok: false, needsVerification: true, code: 'auth/email-not-verified' };
        }
        hydrateVerifiedFirebaseUser(cred.user);
        return { ok: true };
      } catch (err) {
        const code = (err as { code?: string })?.code;
        return {
          ok: false,
          code,
          error: err instanceof Error ? err.message : 'Authentication failed',
        };
      }
    },
    [hydrateVerifiedFirebaseUser]
  );

  const registerAccount = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      role: UserRole
    ): Promise<{
      ok: boolean;
      error?: string;
      code?: string;
      needsVerification?: boolean;
      verificationSent?: boolean;
      verificationErrorCode?: string;
    }> => {
      const normalized = email.trim().toLowerCase();
      const trimmedName = fullName.trim();
      const safeRole = normalizePublicSignupRole(role);
      setCurrentUser(null);

      try {
        const { cred, verificationSent, verificationErrorCode } = await registerWithEmailFirebase(
          trimmedName,
          normalized,
          password,
          lang
        );
        saveSignupProfile([cred.user.uid, normalized], {
          fullName: trimmedName,
          email: normalized,
          role: safeRole,
          emailVerified: false,
        });
        setPendingVerificationEmail(normalized);
        setPendingVerificationReason('signup');
        return {
          ok: true,
          needsVerification: true,
          verificationSent,
          verificationErrorCode,
        };
      } catch (err) {
        const code = (err as { code?: string })?.code;
        return {
          ok: false,
          code,
          error: err instanceof Error ? err.message : 'Registration failed',
        };
      }
    },
    [lang]
  );

  const resendVerificationEmail = useCallback(async (): Promise<{
    ok: boolean;
    alreadyVerified?: boolean;
    code?: string;
    error?: string;
  }> => {
    try {
      const res = await resendEmailVerificationFirebase(lang);
      if (res.alreadyVerified && auth?.currentUser) {
        hydrateVerifiedFirebaseUser(auth.currentUser);
      }
      return { ok: true, alreadyVerified: res.alreadyVerified };
    } catch (err) {
      const code = (err as { code?: string })?.code;
      return {
        ok: false,
        code,
        error: err instanceof Error ? err.message : 'Failed to resend verification email',
      };
    }
  }, [hydrateVerifiedFirebaseUser, lang]);

  const checkEmailVerification = useCallback(async (): Promise<{
    ok: boolean;
    verified: boolean;
    error?: string;
  }> => {
    try {
      const updatedUser = await reloadCurrentUserFirebase();
      if (updatedUser && updatedUser.emailVerified) {
        hydrateVerifiedFirebaseUser(updatedUser);
        return { ok: true, verified: true };
      }
      return { ok: true, verified: false };
    } catch (err) {
      return {
        ok: false,
        verified: false,
        error: err instanceof Error ? err.message : 'Verification check failed',
      };
    }
  }, [hydrateVerifiedFirebaseUser]);

  const cancelPendingVerification = useCallback(async () => {
    try {
      await signOutFirebase();
    } catch {
      // ignore
    }
    setPendingVerificationEmail(null);
    setPendingVerificationReason(null);
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const result = await signInWithGoogleFirebase();
      setGmailAccessToken(getGmailAccessToken());
      setGmailEmail(getCachedGmailEmail() ?? result.user.email ?? null);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google sign-in failed',
      };
    }
  }, []);

  const connectGmail = useCallback(async (): Promise<{
    ok: boolean;
    email?: string | null;
    error?: string;
  }> => {
    try {
      const res = await connectGoogleGmailFirebase();
      setGmailAccessToken(res.accessToken);
      setGmailEmail(res.email);
      return { ok: true, email: res.email };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gmail authorization failed',
      };
    }
  }, []);

  const clearGmailToken = useCallback(() => {
    clearGmailAccessToken();
    setGmailAccessToken(null);
  }, []);

  const disconnectGmail = useCallback(() => {
    clearGmailAccessToken();
    setGmailAccessToken(null);
    setGmailEmail(null);
  }, []);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = email.trim().toLowerCase();
      try {
        await sendResetEmailFirebase(normalized);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Password reset failed',
        };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    clearGmailAccessToken();
    setGmailAccessToken(null);
    setGmailEmail(null);
    try {
      await signOutFirebase();
    } catch {
      // ignore
    }
    cloudSyncedUidRef.current = null;
    cloudSyncInFlightRef.current = null;
    billingRefreshPromiseRef.current = null;
    setCurrentUser(null);
    setCurrentSubscription(null);
    setSubscriptionHistory([]);
    setWallet(null);
    setMyReferrals([]);
    setMyWithdrawals([]);
    setSubscriptionLoadState('idle');
    setBillingError(null);
    setActivePage('dashboard');
    setViewMode('landing');
  }, []);

  const isPlatformAdmin = useMemo(() => {
    return (
      authMode === 'firebase' &&
      Boolean(currentUser?.emailVerified) &&
      isPlatformAdminEmail(currentUser?.email)
    );
  }, [authMode, currentUser?.email, currentUser?.emailVerified]);

  const refreshBillingAndCommission = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (!authReady) {
      return { ok: false, error: 'جاري التحقق من اكتمال جلسة المصادقة (onAuthStateChanged)...' };
    }
    if (authMode !== 'firebase' || !currentUser?.uid) {
      return { ok: false, error: t.billing.chargilyAuthRequired };
    }
    if (!currentUser.emailVerified) {
      const msg = t.auth.emailNotVerified;
      setBillingError(msg);
      setSubscriptionLoadState('error');
      return { ok: false, error: msg };
    }
    if (billingRefreshPromiseRef.current) {
      return billingRefreshPromiseRef.current;
    }

    setSubscriptionLoadState('loading');
    setBillingError(null);
    const uidToLoad = currentUser.uid;
    let promise: Promise<{ ok: boolean; error?: string }> | null = null;
    promise = (async (): Promise<{ ok: boolean; error?: string }> => {
      try {
        const [subRes, commRes] = await Promise.all([
          loadUserSubscriptions(uidToLoad),
          loadUserCommissionWorkspace(uidToLoad),
        ]);
        setCurrentSubscription(subRes.latest);
        setSubscriptionHistory(subRes.history);
        setWallet(commRes.wallet);
        setMyReferrals(commRes.referrals);
        setMyWithdrawals(commRes.withdrawals);
        setBillingError(null);
        setSubscriptionLoadState('loaded');
        return { ok: true };
      } catch (err) {
        const msg = formatCloudAuthOrFirestoreError(err);
        setBillingError(msg);
        setSubscriptionLoadState('error');
        return { ok: false, error: msg };
      } finally {
        if (billingRefreshPromiseRef.current === promise) {
          billingRefreshPromiseRef.current = null;
        }
      }
    })();
    billingRefreshPromiseRef.current = promise;
    return promise;
  }, [
    authMode,
    authReady,
    currentUser?.emailVerified,
    currentUser?.uid,
    t.auth.emailNotVerified,
    t.billing.chargilyAuthRequired,
  ]);

  const refreshAdminOverview = useCallback(async () => {
    if (
      !authReady ||
      authMode !== 'firebase' ||
      !currentUser?.emailVerified ||
      !isPlatformAdminEmail(currentUser?.email)
    ) {
      return;
    }
    try {
      const overview = await loadAdminCloudOverview();
      setAdminOverview(overview);
    } catch {
      // handled in store
    }
  }, [authMode, authReady, currentUser?.email, currentUser?.emailVerified]);

  // Verify Chargily Pay redirect callback on return
  useEffect(() => {
    if (!authReady || authMode !== 'firebase' || !currentUser?.uid || !currentUser?.emailVerified) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const statusParam = params.get('chargily_status');
    const urlCheckoutId = params.get('checkout_id');
    const pendingCheckout = loadPendingChargilyCheckout();
    const checkoutId = urlCheckoutId || pendingCheckout?.checkoutId;
    if (!statusParam || !checkoutId) return;

    const cleanUrl = `${window.location.pathname}`;
    window.history.replaceState({}, '', cleanUrl);
    clearPendingChargilyCheckout();

    if (statusParam === 'failed') {
      setActivePage('subscriptions');
      pushToast(t.billing.paymentFailed, 'error');
      return;
    }

    if (statusParam === 'success') {
      setActivePage('subscriptions');
      setBillingBusy(true);
      void (async () => {
        try {
          const verified = await verifyChargilyCheckoutSession(checkoutId);
          if (!verified.ok || !verified.paid || !verified.paymentId || !verified.plan) {
            pushToast(verified.error || t.billing.paymentFailed, 'error');
            return;
          }
          await activateSubscriptionAndCreditReferrer({
            uid: currentUser.uid!,
            plan: verified.plan,
            paymentId: verified.paymentId,
          });
          await refreshBillingAndCommission();
          pushToast(t.billing.paymentSuccess, 'success');
        } catch (err) {
          pushToast(formatCloudAuthOrFirestoreError(err), 'error');
        } finally {
          setBillingBusy(false);
        }
      })();
    }
  }, [
    authMode,
    authReady,
    currentUser?.emailVerified,
    currentUser?.uid,
    pushToast,
    refreshBillingAndCommission,
    t.billing.paymentFailed,
    t.billing.paymentSuccess,
  ]);

  const startChargilySubscription = useCallback(
    async (
      plan: SubscriptionPlan
    ): Promise<{ ok: boolean; code?: string; error?: string }> => {
      if (!authReady || authMode !== 'firebase' || !currentUser?.uid) {
        return { ok: false, error: t.billing.chargilyAuthRequired };
      }
      if (!currentUser.emailVerified) {
        return { ok: false, error: t.auth.emailNotVerified };
      }
      setBillingBusy(true);
      try {
        const res = await createChargilyCheckoutSession({ plan, locale: lang });
        if (!res.ok || !res.checkoutId || !res.checkoutUrl) {
          return { ok: false, code: res.code, error: res.error };
        }
        savePendingChargilyCheckout({ checkoutId: res.checkoutId, plan });
        window.location.assign(res.checkoutUrl);
        return { ok: true };
      } finally {
        setBillingBusy(false);
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid, lang, t.auth.emailNotVerified, t.billing.chargilyAuthRequired]
  );

  const requestWithdrawal = useCallback(
    async (params: {
      amount: number;
      payoutMethod: PayoutMethod;
      accountDetails: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!authReady || authMode !== 'firebase' || !currentUser?.uid) {
        return { ok: false, error: t.billing.chargilyAuthRequired };
      }
      if (!currentUser.emailVerified) {
        return { ok: false, error: t.auth.emailNotVerified };
      }
      setBillingBusy(true);
      try {
        await submitUserWithdrawalRequest({
          uid: currentUser.uid,
          userName: currentUser.name,
          userEmail: currentUser.email,
          amount: params.amount,
          payoutMethod: params.payoutMethod,
          accountDetails: params.accountDetails,
        });
        await refreshBillingAndCommission();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatCloudAuthOrFirestoreError(err),
        };
      } finally {
        setBillingBusy(false);
      }
    },
    [
      authMode,
      authReady,
      currentUser,
      refreshBillingAndCommission,
      t.auth.emailNotVerified,
      t.billing.chargilyAuthRequired,
    ]
  );

  const reviewWithdrawal = useCallback(
    async (params: {
      withdrawal: WithdrawalRecord;
      decision: 'approved' | 'rejected';
      adminNote: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (
        !authReady ||
        authMode !== 'firebase' ||
        !currentUser?.emailVerified ||
        !isPlatformAdminEmail(currentUser?.email)
      ) {
        return { ok: false, error: t.common.errorGeneric };
      }
      setBillingBusy(true);
      try {
        await decideAdminWithdrawalRequest(params);
        await refreshAdminOverview();
        await refreshBillingAndCommission();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatCloudAuthOrFirestoreError(err),
        };
      } finally {
        setBillingBusy(false);
      }
    },
    [authMode, authReady, currentUser?.email, currentUser?.emailVerified, refreshAdminOverview, refreshBillingAndCommission, t.common.errorGeneric]
  );

  const appendNotification = useCallback((notification: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>) => {
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setFullState((prev) => ({
      ...prev,
      notifications: [
        {
          ...notification,
          id: uid('not'),
          createdAt: nowStr,
          read: false,
        },
        ...prev.notifications,
      ],
    }));
  }, []);

  const submitDemoRequest = useCallback((req: Omit<DemoRequest, 'id' | 'createdAt'>) => {
    setFullState((prev) => ({
      ...prev,
      demoRequests: [
        {
          ...req,
          id: uid('req'),
          createdAt: new Date().toISOString().slice(0, 10),
        },
        ...prev.demoRequests,
      ],
    }));
  }, []);

  const addSession = useCallback((slot: Omit<SessionSlot, 'id'>) => {
    setFullState((prev) => ({
      ...prev,
      sessions: [...prev.sessions, { ...slot, id: uid('ses') }],
    }));
  }, []);

  const updateSession = useCallback((slot: SessionSlot) => {
    setFullState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => (s.id === slot.id ? slot : s)),
    }));
  }, []);

  const deleteSession = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== id),
    }));
  }, []);

  const addStudent = useCallback((student: Omit<Student, 'id'>) => {
    setFullState((prev) => ({
      ...prev,
      students: [{ ...student, id: uid('stu') }, ...prev.students],
    }));
  }, []);

  const updateStudent = useCallback((student: Student) => {
    setFullState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === student.id ? student : s)),
    }));
  }, []);

  const importStudents = useCallback((students: Omit<Student, 'id'>[]) => {
    const withIds = students.map((s) => ({ ...s, id: uid('stu') }));
    setFullState((prev) => ({
      ...prev,
      students: [...withIds, ...prev.students],
    }));
  }, []);

  const deleteStudent = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
    }));
  }, []);

  const addClassroom = useCallback(
    (classroom: Omit<Classroom, 'id'>) => {
      const created: Classroom = { ...classroom, id: uid('cls') };
      setFullState((prev) => ({
        ...prev,
        classrooms: [...prev.classrooms, created],
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void saveCloudClassroom(currentUser.uid, created, fullState.institution).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid, fullState.institution]
  );

  const updateClassroom = useCallback(
    (classroom: Classroom) => {
      setFullState((prev) => ({
        ...prev,
        classrooms: prev.classrooms.map((c) => (c.id === classroom.id ? classroom : c)),
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void saveCloudClassroom(currentUser.uid, classroom, fullState.institution).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid, fullState.institution]
  );

  const deleteClassroom = useCallback(
    (id: string) => {
      setFullState((prev) => ({
        ...prev,
        classrooms: prev.classrooms.filter((c) => c.id !== id),
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void removeCloudClassroom(currentUser.uid, id).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid]
  );

  const addStream = useCallback(
    (stream: Omit<StreamTrack, 'id'>) => {
      const created: StreamTrack = { ...stream, id: uid('str') };
      setFullState((prev) => ({
        ...prev,
        streams: [...prev.streams, created],
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void saveCloudStream(currentUser.uid, created, fullState.institution).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid, fullState.institution]
  );

  const updateStream = useCallback(
    (stream: StreamTrack) => {
      setFullState((prev) => ({
        ...prev,
        streams: prev.streams.map((s) => (s.id === stream.id ? stream : s)),
        classrooms: prev.classrooms.map((c) =>
          c.streamId === stream.id ? { ...c, streamName: stream.name } : c
        ),
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void saveCloudStream(currentUser.uid, stream, fullState.institution).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid, fullState.institution]
  );

  const deleteStream = useCallback(
    (id: string) => {
      setFullState((prev) => ({
        ...prev,
        streams: prev.streams.filter((s) => s.id !== id),
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void removeCloudStream(currentUser.uid, id).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid]
  );

  const addSubject = useCallback(
    (subject: Omit<Subject, 'id'>) => {
      const created: Subject = { ...subject, id: uid('sub') };
      setFullState((prev) => ({
        ...prev,
        subjects: [...prev.subjects, created],
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void saveCloudSubject(currentUser.uid, created, fullState.institution).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid, fullState.institution]
  );

  const updateSubject = useCallback(
    (subject: Subject) => {
      setFullState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === subject.id ? subject : s)),
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void saveCloudSubject(currentUser.uid, subject, fullState.institution).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid, fullState.institution]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      setFullState((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void removeCloudSubject(currentUser.uid, id).catch(() => {});
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid]
  );

  const setStudentAttendance = useCallback(
    (
      studentId: string,
      classId: string,
      date: string,
      status: AttendanceStatus,
      note?: string
    ) => {
      const recordedBy = currentUser?.id ?? 'user-teacher-1';
      setFullState((prev) => {
        const existingIdx = prev.attendance.findIndex(
          (a) => a.studentId === studentId && a.date === date
        );
        const nextAttendance: AttendanceRecord[] = [...prev.attendance];
        if (existingIdx >= 0) {
          nextAttendance[existingIdx] = {
            ...nextAttendance[existingIdx],
            status,
            note: note !== undefined ? note : nextAttendance[existingIdx].note,
            recordedBy,
          };
        } else {
          nextAttendance.unshift({
            id: uid('att'),
            studentId,
            classId,
            date,
            status,
            note,
            recordedBy,
          });
        }
        return { ...prev, attendance: nextAttendance };
      });
    },
    [currentUser?.id]
  );

  const markClassAttendance = useCallback(
    (classId: string, date: string, status: AttendanceStatus) => {
      const recordedBy = currentUser?.id ?? 'user-teacher-1';
      setFullState((prev) => {
        const classStudents = prev.students.filter((s) => s.classId === classId);
        const filtered = prev.attendance.filter(
          (a) => !(a.classId === classId && a.date === date)
        );
        const added: AttendanceRecord[] = classStudents.map((s) => ({
          id: uid('att'),
          studentId: s.id,
          classId,
          date,
          status,
          recordedBy,
        }));
        return { ...prev, attendance: [...added, ...filtered] };
      });
    },
    [currentUser?.id]
  );

  const notifyParentAbsence = useCallback(
    (student: Student) => {
      appendNotification({
        title: `تنبيه غياب: ${student.fullName}`,
        body: `تم إرسال إشعار رسمي إلى ولي الأمر (${student.parentName} - ${student.parentPhone}) بسبب تكرار الغياب.`,
        type: 'attendance',
        targetRole: 'all',
      });
    },
    [appendNotification]
  );

  const addAssignment = useCallback(
    (assignment: Omit<Assignment, 'id' | 'createdAt'>) => {
      const createdAt = new Date().toISOString().slice(0, 10);
      setFullState((prev) => ({
        ...prev,
        assignments: [{ ...assignment, id: uid('asg'), createdAt }, ...prev.assignments],
      }));
      appendNotification({
        title: `واجب جديد: ${assignment.title}`,
        body: `آخر أجل للتسليم: ${assignment.dueDate}`,
        type: 'assignment',
        targetRole: 'all',
      });
    },
    [appendNotification]
  );

  const updateAssignmentStatus = useCallback((id: string, status: Assignment['status']) => {
    setFullState((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.id === id ? { ...a, status } : a)),
    }));
  }, []);

  const deleteAssignment = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((a) => a.id !== id),
    }));
  }, []);

  const addGrade = useCallback(
    (grade: Omit<GradeEntry, 'id'>) => {
      setFullState((prev) => ({
        ...prev,
        grades: [{ ...grade, id: uid('grd') }, ...prev.grades],
      }));
      appendNotification({
        title: `تحديث الدرجات: ${grade.assessmentTitle}`,
        body: `تم تسجيل درجة ${grade.score}/${grade.maxScore}.`,
        type: 'grade',
        targetRole: 'all',
      });
    },
    [appendNotification]
  );

  const deleteGrade = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      grades: prev.grades.filter((g) => g.id !== id),
    }));
  }, []);

  const addCalendarEvent = useCallback(
    (event: Omit<CalendarEvent, 'id'>) => {
      setFullState((prev) => ({
        ...prev,
        events: [{ ...event, id: uid('evt') }, ...prev.events],
      }));
      appendNotification({
        title: `موعد جديد: ${event.title}`,
        body: `${event.date} · ${event.startTime} (${event.location})`,
        type: 'meeting',
        targetRole: 'all',
      });
    },
    [appendNotification]
  );

  const deleteCalendarEvent = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
  }, []);

  const addTask = useCallback((task: Omit<TaskItem, 'id'>) => {
    setFullState((prev) => ({
      ...prev,
      tasks: [{ ...task, id: uid('tsk') }, ...prev.tasks],
    }));
  }, []);

  const updateTaskStatus = useCallback((id: string, status: TaskStatus) => {
    setFullState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

  const addAnnouncement = useCallback(
    (ann: Omit<Announcement, 'id' | 'createdAt'>) => {
      setFullState((prev) => ({
        ...prev,
        announcements: [
          { ...ann, id: uid('ann'), createdAt: new Date().toISOString().slice(0, 10) },
          ...prev.announcements,
        ],
      }));
      appendNotification({
        title: `إعلان جديد: ${ann.title}`,
        body: ann.body.slice(0, 90),
        type: 'announcement',
        targetRole: 'all',
      });
    },
    [appendNotification]
  );

  const deleteAnnouncement = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
  }, []);

  const sendMessage = useCallback(
    (msg: Omit<MessageItem, 'id' | 'createdAt' | 'read'>) => {
      setFullState((prev) => ({
        ...prev,
        messages: [
          {
            ...msg,
            id: uid('msg'),
            createdAt: new Date().toISOString().slice(0, 10),
            read: false,
          },
          ...prev.messages,
        ],
      }));
      appendNotification({
        title: `رسالة جديدة من ${msg.senderName}`,
        body: msg.subject,
        type: 'message',
        targetRole: 'all',
      });
    },
    [appendNotification]
  );

  const markMessageRead = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => (m.id === id ? { ...m, read: true } : m)),
    }));
  }, []);

  const addDocumentFile = useCallback((file: Omit<DocumentFile, 'id' | 'uploadedAt'>) => {
    setFullState((prev) => ({
      ...prev,
      files: [
        { ...file, id: uid('fil'), uploadedAt: new Date().toISOString().slice(0, 10) },
        ...prev.files,
      ],
    }));
  }, []);

  const deleteDocumentFile = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      files: prev.files.filter((f) => f.id !== id),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setFullState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const updateInstitution = useCallback(
    (institution: Institution) => {
      setFullState((prev) => ({ ...prev, institution }));
      if (authReady && authMode === 'firebase' && currentUser?.uid && currentUser?.emailVerified) {
        void saveCloudInstitution(currentUser.uid, institution).catch(() => {
          // error logged by handleFirestoreError
        });
      }
    },
    [authMode, authReady, currentUser?.emailVerified, currentUser?.uid]
  );

  const addStaffMember = useCallback((user: Omit<UserProfile, 'id'>) => {
    setFullState((prev) => ({
      ...prev,
      users: [...prev.users, { ...user, id: uid('usr') }],
    }));
  }, []);

  const updateStaffMember = useCallback((user: UserProfile) => {
    setFullState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === user.id ? user : u)),
    }));
  }, []);

  const deleteStaffMember = useCallback((id: string) => {
    setFullState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== id),
    }));
  }, []);

  const scopedState = useMemo(() => {
    if (!currentUser) return fullState;
    return getScopedStateForUser(fullState, currentUser);
  }, [fullState, currentUser]);

  const value: AppContextValue = {
    viewMode,
    setViewMode,
    activePage,
    setActivePage,
    theme,
    toggleTheme,
    currentUser,
    authMode,
    authReady,
    firebaseConnected,
    pendingVerificationEmail,
    pendingVerificationReason,
    fullState,
    scopedState,
    toasts,
    pushToast,
    dismissToast,
    loginWithEmail,
    registerAccount,
    resendVerificationEmail,
    checkEmailVerification,
    cancelPendingVerification,
    loginWithGoogle,
    gmailAccessToken,
    gmailEmail,
    gmailConnected: Boolean(gmailAccessToken),
    connectGmail,
    disconnectGmail,
    clearGmailToken,
    requestPasswordReset,
    logout,
    submitDemoRequest,
    addSession,
    updateSession,
    deleteSession,
    addStudent,
    updateStudent,
    importStudents,
    deleteStudent,
    addClassroom,
    updateClassroom,
    deleteClassroom,
    addStream,
    updateStream,
    deleteStream,
    addSubject,
    updateSubject,
    deleteSubject,
    setStudentAttendance,
    markClassAttendance,
    notifyParentAbsence,
    addAssignment,
    updateAssignmentStatus,
    deleteAssignment,
    addGrade,
    deleteGrade,
    addCalendarEvent,
    deleteCalendarEvent,
    addTask,
    updateTaskStatus,
    deleteTask,
    addAnnouncement,
    deleteAnnouncement,
    sendMessage,
    markMessageRead,
    addDocumentFile,
    deleteDocumentFile,
    markAllNotificationsRead,
    updateInstitution,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    isPlatformAdmin,
    chargilyConfigured,
    chargilyMode,
    currentSubscription,
    subscriptionHistory,
    wallet,
    myReferrals,
    myWithdrawals,
    adminOverview,
    subscriptionLoadState,
    billingBusy,
    billingError,
    startChargilySubscription,
    refreshBillingAndCommission,
    requestWithdrawal,
    refreshAdminOverview,
    reviewWithdrawal,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
