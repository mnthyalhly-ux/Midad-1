import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type {
  PayoutMethod,
  ReferralRecord,
  SubscriptionPlan,
  SubscriptionRecord,
  WalletRecord,
  WithdrawalRecord,
  WithdrawalStatus,
} from '../types/edu';
import {
  calculateReferralCommission,
  computeSubscriptionWindow,
  normalizeSubscriptionRecord,
  selectLatestSubscription,
  WITHDRAWAL_MINIMUM_DZD,
} from '../utils/subscriptionLogic';
import {
  auth,
  db,
  formatCloudAuthOrFirestoreError,
  handleFirestoreError,
  OperationType,
  resolveAuthenticatedCloudUser,
  waitForAuthReady,
  withAuthenticatedCloudRetry,
} from './firebase';

const PENDING_REF_KEY = 'edu_organize_pending_ref_v1';
const PENDING_CHECKOUT_KEY = 'edu_organize_pending_chargily_v1';

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || `id-${Date.now()}`;
}

function clampString(value: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  const base = trimmed.length >= minLen ? trimmed : fallback;
  return base.slice(0, maxLen);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

export function savePendingReferralCode(refUid: string): void {
  try {
    if (/^[a-zA-Z0-9_-]{3,128}$/.test(refUid)) {
      localStorage.setItem(PENDING_REF_KEY, refUid);
    }
  } catch {
    // ignore storage errors
  }
}

export function getPendingReferralCode(): string | null {
  try {
    const val = localStorage.getItem(PENDING_REF_KEY);
    if (!val || !/^[a-zA-Z0-9_-]{3,128}$/.test(val)) return null;
    return val;
  } catch {
    return null;
  }
}

export function clearPendingReferralCode(): void {
  try {
    localStorage.removeItem(PENDING_REF_KEY);
  } catch {
    // ignore
  }
}

export function savePendingChargilyCheckout(data: {
  checkoutId: string;
  plan: SubscriptionPlan;
}): void {
  try {
    sessionStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function loadPendingChargilyCheckout(): {
  checkoutId: string;
  plan: SubscriptionPlan;
} | null {
  try {
    const raw = sessionStorage.getItem(PENDING_CHECKOUT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { checkoutId: string; plan: SubscriptionPlan };
  } catch {
    return null;
  }
}

export function clearPendingChargilyCheckout(): void {
  try {
    sessionStorage.removeItem(PENDING_CHECKOUT_KEY);
  } catch {
    // ignore
  }
}

// --- Chargily Pay Backend API ---

export async function fetchChargilyConfig(): Promise<{
  configured: boolean;
  mode: 'test' | 'live';
}> {
  try {
    await waitForAuthReady();
    const headers: Record<string, string> = {};
    if (auth?.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken(true);
        headers.Authorization = `Bearer ${token}`;
      } catch {
        // allow config status check without failing public landing page
      }
    }
    const res = await fetch('/api/chargily/config', { headers });
    if (!res.ok) return { configured: false, mode: 'test' };
    return (await res.json()) as { configured: boolean; mode: 'test' | 'live' };
  } catch {
    return { configured: false, mode: 'test' };
  }
}

export async function createChargilyCheckoutSession(params: {
  plan: SubscriptionPlan;
  locale: string;
}): Promise<{
  ok: boolean;
  checkoutId?: string;
  checkoutUrl?: string;
  code?: string;
  error?: string;
}> {
  const authRes = await resolveAuthenticatedCloudUser(undefined, { forceRefresh: true });
  if (!authRes.ok) {
    return { ok: false, code: authRes.code, error: authRes.reason };
  }
  try {
    let token = authRes.token;
    const origin = window.location.origin;
    const successUrl = `${origin}/?chargily_status=success&plan=${params.plan}`;
    const failureUrl = `${origin}/?chargily_status=failed&plan=${params.plan}`;

    const doRequest = (idToken: string) =>
      fetch('/api/chargily/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          plan: params.plan,
          successUrl,
          failureUrl,
          locale: params.locale === 'fr' || params.locale === 'en' ? params.locale : 'ar',
        }),
      });

    let res = await doRequest(token);
    if (res.status === 401) {
      token = await authRes.user.getIdToken(true);
      res = await doRequest(token);
    }

    const data = (await res.json()) as {
      checkoutId?: string;
      checkoutUrl?: string;
      code?: string;
      error?: string;
    };

    if (!res.ok || !data.checkoutId || !data.checkoutUrl) {
      return {
        ok: false,
        code: data.code,
        error: data.error || 'تعذر بدء جلسة الدفع عبر Chargily Pay.',
      };
    }

    return {
      ok: true,
      checkoutId: data.checkoutId,
      checkoutUrl: data.checkoutUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error: formatCloudAuthOrFirestoreError(err),
    };
  }
}

export async function verifyChargilyCheckoutSession(checkoutId: string): Promise<{
  ok: boolean;
  paid: boolean;
  status?: string;
  paymentId?: string;
  plan?: SubscriptionPlan;
  price?: number;
  error?: string;
}> {
  const authRes = await resolveAuthenticatedCloudUser(undefined, { forceRefresh: true });
  if (!authRes.ok) {
    return { ok: false, paid: false, error: authRes.reason };
  }
  try {
    let token = authRes.token;
    let res = await fetch(`/api/chargily/checkout/${encodeURIComponent(checkoutId)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.status === 401) {
      token = await authRes.user.getIdToken(true);
      res = await fetch(`/api/chargily/checkout/${encodeURIComponent(checkoutId)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    }
    const data = (await res.json()) as {
      paid?: boolean;
      status?: string;
      paymentId?: string;
      plan?: SubscriptionPlan;
      price?: number;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, paid: false, error: data.error || 'تعذر التحقق من حالة الدفع.' };
    }
    return {
      ok: true,
      paid: Boolean(data.paid),
      status: data.status,
      paymentId: data.paymentId,
      plan: data.plan,
      price: data.price,
    };
  } catch (err) {
    return {
      ok: false,
      paid: false,
      error: formatCloudAuthOrFirestoreError(err),
    };
  }
}

// --- Firestore Operations for subscriptions, referrals, wallets, withdrawals ---

const walletBootstrapInFlight = new Map<string, Promise<void>>();

export async function ensureWalletAndReferralOnLogin(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const authRes = await resolveAuthenticatedCloudUser(params.uid, { forceRefresh: true });
  if (!db || !authRes.ok) return;
  const uid = safeId(params.uid);
  const pending = walletBootstrapInFlight.get(uid);
  if (pending) {
    return pending;
  }

  const run = (async () => {
    const walletPath = `wallets/${uid}`;
    const walletRef = doc(db!, 'wallets', uid);

    try {
      await withAuthenticatedCloudRetry(async () => {
        const walletSnap = await getDoc(walletRef);
        if (!walletSnap.exists()) {
          await setDoc(walletRef, {
            userId: uid,
            balance: 0,
            totalEarned: 0,
            totalWithdrawn: 0,
            currency: 'DZD',
            updatedAt: serverTimestamp(),
          });
        }
      }, params.uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, walletPath);
    }

    const pendingReferrer = getPendingReferralCode();
    if (!pendingReferrer || pendingReferrer === uid) {
      clearPendingReferralCode();
      return;
    }

    const referralPath = `referrals/${uid}`;
    const referralRef = doc(db!, 'referrals', uid);
    try {
      await withAuthenticatedCloudRetry(async () => {
        const existingRefSnap = await getDoc(referralRef);
        if (!existingRefSnap.exists()) {
          await setDoc(referralRef, {
            referrerId: safeId(pendingReferrer),
            referredUserId: uid,
            referredEmail: clampString(params.email, 3, 160, 'user@edu.local'),
            referredName: clampString(params.displayName, 1, 100, 'مستخدم جديد'),
            status: 'registered',
            plan: 'none',
            commissionAmount: 0,
            rewarded: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }, params.uid);
      clearPendingReferralCode();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, referralPath);
    }
  })().finally(() => {
    walletBootstrapInFlight.delete(uid);
  });

  walletBootstrapInFlight.set(uid, run);
  return run;
}

function mapSubscriptionDoc(id: string, data: DocumentData): SubscriptionRecord {
  const plan: SubscriptionPlan = data.plan === 'annual' ? 'annual' : 'monthly';
  return {
    id,
    userId: String(data.userId || ''),
    plan,
    price: Number(data.price || (plan === 'annual' ? 4000 : 500)),
    currency: 'DZD',
    status: data.status === 'expired' ? 'expired' : 'active',
    startDate: String(data.startDate || ''),
    endDate: String(data.endDate || ''),
    paymentId: String(data.paymentId || id),
    createdAt: toIsoString(data.createdAt),
  };
}

export async function loadUserSubscriptions(uid: string): Promise<{
  latest: SubscriptionRecord | null;
  history: SubscriptionRecord[];
}> {
  const authRes = await resolveAuthenticatedCloudUser(uid, { forceRefresh: true });
  if (!authRes.ok) {
    throw new Error(authRes.reason);
  }
  if (!db) {
    throw new Error('قاعدة بيانات Firestore غير مهيأة.');
  }
  const authed = authRes.user;
  const firestore = db;
  const safeUid = safeId(uid);
  const path = `subscriptions?userId=${safeUid}`;
  try {
    const snap = await withAuthenticatedCloudRetry(() => {
      const q = query(collection(firestore, 'subscriptions'), where('userId', '==', safeUid), limit(25));
      return getDocs(q);
    }, uid);
    const now = new Date();
    const list: SubscriptionRecord[] = [];
    const expireUpdates: Promise<void>[] = [];

    snap.forEach((docSnap) => {
      const raw = mapSubscriptionDoc(docSnap.id, docSnap.data());
      const normalized = normalizeSubscriptionRecord(raw, now);
      if (raw.status === 'active' && normalized.status === 'expired' && authed.emailVerified) {
        expireUpdates.push(
          withAuthenticatedCloudRetry(
            () => updateDoc(doc(firestore, 'subscriptions', docSnap.id), { status: 'expired' }),
            uid
          ).catch(() => {})
        );
      }
      list.push(normalized);
    });

    if (expireUpdates.length > 0) {
      await Promise.all(expireUpdates);
    }

    list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return {
      latest: selectLatestSubscription(list, now),
      history: list,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function activateSubscriptionAndCreditReferrer(params: {
  uid: string;
  plan: SubscriptionPlan;
  paymentId: string;
}): Promise<SubscriptionRecord> {
  const authRes = await resolveAuthenticatedCloudUser(params.uid, { forceRefresh: true });
  if (!authRes.ok) {
    throw new Error(authRes.reason);
  }
  if (!db) {
    throw new Error('قاعدة بيانات Firestore غير مهيأة.');
  }
  const uid = safeId(params.uid);
  const paymentId = safeId(params.paymentId);
  const subRef = doc(db, 'subscriptions', paymentId);
  const subPath = `subscriptions/${paymentId}`;
  const windowInfo = computeSubscriptionWindow(params.plan);

  let savedSub: SubscriptionRecord;
  try {
    savedSub = await withAuthenticatedCloudRetry(async () => {
      const existingSub = await getDoc(subRef);
      if (existingSub.exists()) {
        return normalizeSubscriptionRecord(mapSubscriptionDoc(existingSub.id, existingSub.data()));
      }
      await setDoc(subRef, {
        userId: uid,
        plan: windowInfo.plan,
        price: windowInfo.price,
        currency: 'DZD',
        status: 'active',
        startDate: windowInfo.startDate,
        endDate: windowInfo.endDate,
        paymentId,
        createdAt: serverTimestamp(),
      });
      return {
        id: paymentId,
        userId: uid,
        plan: windowInfo.plan,
        price: windowInfo.price,
        currency: 'DZD',
        status: 'active',
        startDate: windowInfo.startDate,
        endDate: windowInfo.endDate,
        paymentId,
        createdAt: windowInfo.startDate,
      };
    }, params.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subPath);
  }

  // Credit referrer atomically if user was referred and not yet rewarded
  const referralRef = doc(db, 'referrals', uid);
  const referralPath = `referrals/${uid}`;
  try {
    await withAuthenticatedCloudRetry(async () => {
      const refSnap = await getDoc(referralRef);
      if (refSnap.exists()) {
        const refData = refSnap.data() as DocumentData;
        const referrerId = safeId(String(refData.referrerId || ''));
        if (refData.rewarded === false && referrerId && referrerId !== uid) {
          const commissionAmount = calculateReferralCommission(params.plan);
          const walletRef = doc(db!, 'wallets', referrerId);
          const walletSnap = await getDoc(walletRef);
          const batch = writeBatch(db!);

          batch.update(referralRef, {
            status: 'subscribed',
            plan: params.plan,
            commissionAmount,
            rewarded: true,
            updatedAt: serverTimestamp(),
          });

          if (walletSnap.exists()) {
            const wData = walletSnap.data() as DocumentData;
            const prevBalance = Number(wData.balance || 0);
            const prevEarned = Number(wData.totalEarned || 0);
            batch.update(walletRef, {
              balance: prevBalance + commissionAmount,
              totalEarned: prevEarned + commissionAmount,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(walletRef, {
              userId: referrerId,
              balance: commissionAmount,
              totalEarned: commissionAmount,
              totalWithdrawn: 0,
              currency: 'DZD',
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
        }
      }
    }, params.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, referralPath);
  }

  return savedSub;
}

function mapWalletDoc(uid: string, data?: DocumentData): WalletRecord {
  if (!data) {
    return {
      userId: uid,
      balance: 0,
      totalEarned: 0,
      totalWithdrawn: 0,
      currency: 'DZD',
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    userId: String(data.userId || uid),
    balance: Number(data.balance || 0),
    totalEarned: Number(data.totalEarned || 0),
    totalWithdrawn: Number(data.totalWithdrawn || 0),
    currency: 'DZD',
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapReferralDoc(id: string, data: DocumentData): ReferralRecord {
  return {
    id,
    referrerId: String(data.referrerId || ''),
    referredUserId: String(data.referredUserId || id),
    referredEmail: String(data.referredEmail || ''),
    referredName: String(data.referredName || ''),
    status: data.status === 'subscribed' ? 'subscribed' : 'registered',
    plan: data.plan === 'monthly' || data.plan === 'annual' ? data.plan : 'none',
    commissionAmount: Number(data.commissionAmount || 0),
    rewarded: Boolean(data.rewarded),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapWithdrawalDoc(id: string, data: DocumentData): WithdrawalRecord {
  const status: WithdrawalStatus =
    data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending';
  const payoutMethod: PayoutMethod =
    data.payoutMethod === 'baridimob' || data.payoutMethod === 'bank' ? data.payoutMethod : 'ccp';
  return {
    id,
    userId: String(data.userId || ''),
    userName: String(data.userName || ''),
    userEmail: String(data.userEmail || ''),
    amount: Number(data.amount || 0),
    currency: 'DZD',
    payoutMethod,
    accountDetails: String(data.accountDetails || ''),
    status,
    adminNote: String(data.adminNote || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function loadUserCommissionWorkspace(uid: string): Promise<{
  wallet: WalletRecord;
  referrals: ReferralRecord[];
  withdrawals: WithdrawalRecord[];
}> {
  const authRes = await resolveAuthenticatedCloudUser(uid, { forceRefresh: true });
  if (!authRes.ok) {
    throw new Error(authRes.reason);
  }
  if (!db) {
    throw new Error('قاعدة بيانات Firestore غير مهيأة.');
  }
  const safeUid = safeId(uid);

  let wallet: WalletRecord = mapWalletDoc(safeUid);
  try {
    const wSnap = await withAuthenticatedCloudRetry(
      () => getDoc(doc(db!, 'wallets', safeUid)),
      uid
    );
    if (wSnap.exists()) {
      wallet = mapWalletDoc(safeUid, wSnap.data());
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `wallets/${safeUid}`);
  }

  let referrals: ReferralRecord[] = [];
  try {
    const rSnap = await withAuthenticatedCloudRetry(
      () =>
        getDocs(
          query(collection(db!, 'referrals'), where('referrerId', '==', safeUid), limit(100))
        ),
      uid
    );
    referrals = rSnap.docs.map((d) => mapReferralDoc(d.id, d.data()));
    referrals.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `referrals?referrerId=${safeUid}`);
  }

  let withdrawals: WithdrawalRecord[] = [];
  try {
    const wqSnap = await withAuthenticatedCloudRetry(
      () =>
        getDocs(
          query(collection(db!, 'withdrawals'), where('userId', '==', safeUid), limit(50))
        ),
      uid
    );
    withdrawals = wqSnap.docs.map((d) => mapWithdrawalDoc(d.id, d.data()));
    withdrawals.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `withdrawals?userId=${safeUid}`);
  }

  return { wallet, referrals, withdrawals };
}

export async function submitUserWithdrawalRequest(params: {
  uid: string;
  userName: string;
  userEmail: string;
  amount: number;
  payoutMethod: PayoutMethod;
  accountDetails: string;
}): Promise<WithdrawalRecord> {
  const authRes = await resolveAuthenticatedCloudUser(params.uid, { forceRefresh: true });
  if (!authRes.ok) {
    throw new Error(authRes.reason);
  }
  if (!db) {
    throw new Error('قاعدة بيانات Firestore غير مهيأة.');
  }
  const uid = safeId(params.uid);
  const amount = Math.floor(Number(params.amount));
  if (amount < WITHDRAWAL_MINIMUM_DZD) {
    throw new Error(`Minimum withdrawal is ${WITHDRAWAL_MINIMUM_DZD} DZD`);
  }

  const walletRef = doc(db, 'wallets', uid);
  const withdrawalId = `wd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const withdrawalRef = doc(db, 'withdrawals', withdrawalId);

  try {
    return await withAuthenticatedCloudRetry(async () => {
      const walletSnap = await getDoc(walletRef);
      if (!walletSnap.exists()) {
        throw new Error('Wallet not found');
      }
      const prevBalance = Number((walletSnap.data() as DocumentData).balance || 0);
      if (prevBalance < WITHDRAWAL_MINIMUM_DZD || prevBalance < amount) {
        throw new Error('Insufficient wallet balance');
      }

      const cleanName = clampString(params.userName, 1, 100, 'مستخدم');
      const cleanEmail = clampString(params.userEmail, 3, 160, 'user@edu.local');
      const cleanDetails = clampString(params.accountDetails, 4, 120, '000000');

      const batch = writeBatch(db!);
      batch.update(walletRef, {
        balance: prevBalance - amount,
        updatedAt: serverTimestamp(),
      });
      batch.set(withdrawalRef, {
        userId: uid,
        userName: cleanName,
        userEmail: cleanEmail,
        amount,
        currency: 'DZD',
        payoutMethod: params.payoutMethod,
        accountDetails: cleanDetails,
        status: 'pending',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const nowIso = new Date().toISOString();
      return {
        id: withdrawalId,
        userId: uid,
        userName: cleanName,
        userEmail: cleanEmail,
        amount,
        currency: 'DZD',
        payoutMethod: params.payoutMethod,
        accountDetails: cleanDetails,
        status: 'pending',
        adminNote: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }, params.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `withdrawals/${withdrawalId}`);
  }
}

export interface AdminCloudOverview {
  users: { uid: string; displayName: string; role: string; createdAt: string }[];
  subscriptions: SubscriptionRecord[];
  referrals: ReferralRecord[];
  wallets: WalletRecord[];
  withdrawals: WithdrawalRecord[];
}

export async function loadAdminCloudOverview(): Promise<AdminCloudOverview> {
  const authRes = await resolveAuthenticatedCloudUser(undefined, { forceRefresh: true });
  if (!authRes.ok) {
    throw new Error(authRes.reason);
  }
  if (!db) {
    throw new Error('قاعدة بيانات Firestore غير مهيأة.');
  }

  let users: AdminCloudOverview['users'] = [];
  try {
    const snap = await withAuthenticatedCloudRetry(() =>
      getDocs(query(collection(db!, 'users'), limit(100)))
    );
    users = snap.docs.map((d) => {
      const data = d.data() as DocumentData;
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || ''),
        role: String(data.role || 'parent'),
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  let subscriptions: SubscriptionRecord[] = [];
  try {
    const snap = await withAuthenticatedCloudRetry(() =>
      getDocs(query(collection(db!, 'subscriptions'), limit(100)))
    );
    const now = new Date();
    subscriptions = snap.docs.map((d) =>
      normalizeSubscriptionRecord(mapSubscriptionDoc(d.id, d.data()), now)
    );
    subscriptions.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptions');
  }

  let referrals: ReferralRecord[] = [];
  try {
    const snap = await withAuthenticatedCloudRetry(() =>
      getDocs(query(collection(db!, 'referrals'), limit(100)))
    );
    referrals = snap.docs.map((d) => mapReferralDoc(d.id, d.data()));
    referrals.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referrals');
  }

  let wallets: WalletRecord[] = [];
  try {
    const snap = await withAuthenticatedCloudRetry(() =>
      getDocs(query(collection(db!, 'wallets'), limit(100)))
    );
    wallets = snap.docs.map((d) => mapWalletDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wallets');
  }

  let withdrawals: WithdrawalRecord[] = [];
  try {
    const snap = await withAuthenticatedCloudRetry(() =>
      getDocs(query(collection(db!, 'withdrawals'), limit(100)))
    );
    withdrawals = snap.docs.map((d) => mapWithdrawalDoc(d.id, d.data()));
    withdrawals.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'withdrawals');
  }

  return { users, subscriptions, referrals, wallets, withdrawals };
}

export async function decideAdminWithdrawalRequest(params: {
  withdrawal: WithdrawalRecord;
  decision: 'approved' | 'rejected';
  adminNote: string;
}): Promise<void> {
  const authRes = await resolveAuthenticatedCloudUser(undefined, { forceRefresh: true });
  if (!authRes.ok) {
    throw new Error(authRes.reason);
  }
  if (!db) {
    throw new Error('قاعدة بيانات Firestore غير مهيأة.');
  }
  const { withdrawal, decision, adminNote } = params;
  const withdrawalRef = doc(db, 'withdrawals', withdrawal.id);
  const walletRef = doc(db, 'wallets', safeId(withdrawal.userId));
  const path = `withdrawals/${withdrawal.id}`;

  try {
    await withAuthenticatedCloudRetry(async () => {
      const walletSnap = await getDoc(walletRef);
      const batch = writeBatch(db!);
      batch.update(withdrawalRef, {
        status: decision,
        adminNote: adminNote.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      });

      if (walletSnap.exists()) {
        const wData = walletSnap.data() as DocumentData;
        const prevBalance = Number(wData.balance || 0);
        const prevWithdrawn = Number(wData.totalWithdrawn || 0);
        if (decision === 'approved') {
          batch.update(walletRef, {
            totalWithdrawn: prevWithdrawn + withdrawal.amount,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(walletRef, {
            balance: prevBalance + withdrawal.amount,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
