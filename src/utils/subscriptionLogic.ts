import type {
  PageId,
  SubscriptionPlan,
  SubscriptionRecord,
  SubscriptionStatus,
  UserRole,
} from '../types/edu';

export const SUBSCRIPTION_PLANS: Record<
  SubscriptionPlan,
  {
    id: SubscriptionPlan;
    priceDzd: number;
    currency: 'DZD';
    durationDays: number;
    referralCommissionDzd: number;
  }
> = {
  monthly: {
    id: 'monthly',
    priceDzd: 500,
    currency: 'DZD',
    durationDays: 30,
    referralCommissionDzd: 200,
  },
  annual: {
    id: 'annual',
    priceDzd: 4000,
    currency: 'DZD',
    durationDays: 365,
    referralCommissionDzd: 700,
  },
};

export const WITHDRAWAL_MINIMUM_DZD = 3000;

export const PAID_MODULE_PAGES: readonly PageId[] = [
  'timetable',
  'students',
  'attendance',
  'assignments',
  'calendar',
  'tasks',
  'announcements',
  'files',
  'reports',
];

export const PARENT_CORE_PAGES: readonly PageId[] = [
  'dashboard',
  'timetable',
  'attendance',
  'assignments',
  'calendar',
  'announcements',
  'files',
];

export type SubscriptionLoadState = 'idle' | 'loading' | 'loaded' | 'error';

export const PLATFORM_ADMIN_EMAIL = 'mnthyalhly9@gmail.com';

export function isPlatformAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL);
}

export function computeSubscriptionWindow(
  plan: SubscriptionPlan,
  startInput: Date = new Date()
): {
  plan: SubscriptionPlan;
  price: number;
  currency: 'DZD';
  status: SubscriptionStatus;
  durationDays: number;
  startDate: string;
  endDate: string;
} {
  const spec = SUBSCRIPTION_PLANS[plan];
  const start = new Date(startInput.getTime());
  const end = new Date(startInput.getTime() + spec.durationDays * 24 * 60 * 60 * 1000);
  return {
    plan,
    price: spec.priceDzd,
    currency: 'DZD',
    status: 'active',
    durationDays: spec.durationDays,
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
}

export function isSubscriptionExpired(
  subscription: Pick<SubscriptionRecord, 'status' | 'endDate'> | null | undefined,
  now: Date = new Date()
): boolean {
  if (!subscription) return false;
  if (subscription.status === 'expired') return true;
  const endMs = Date.parse(subscription.endDate);
  if (Number.isNaN(endMs)) return true;
  return endMs <= now.getTime();
}

export function normalizeSubscriptionRecord(
  subscription: SubscriptionRecord,
  now: Date = new Date()
): SubscriptionRecord {
  if (isSubscriptionExpired(subscription, now)) {
    return { ...subscription, status: 'expired' };
  }
  return subscription;
}

export function selectLatestSubscription(
  records: SubscriptionRecord[],
  now: Date = new Date()
): SubscriptionRecord | null {
  if (records.length === 0) return null;
  const normalized = records.map((item) => normalizeSubscriptionRecord(item, now));
  normalized.sort((a, b) => Date.parse(b.endDate) - Date.parse(a.endDate));
  const active = normalized.find((item) => item.status === 'active');
  return active ?? normalized[0];
}

export function calculateReferralCommission(plan: SubscriptionPlan): number {
  return SUBSCRIPTION_PLANS[plan].referralCommissionDzd;
}

export function canRequestWithdrawal(balance: number, requestedAmount?: number): boolean {
  if (typeof balance !== 'number' || Number.isNaN(balance) || balance < WITHDRAWAL_MINIMUM_DZD) {
    return false;
  }
  if (requestedAmount === undefined) return true;
  if (Number.isNaN(requestedAmount)) return false;
  return requestedAmount >= WITHDRAWAL_MINIMUM_DZD && requestedAmount <= balance;
}

export function buildReferralLink(origin: string, userId: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/?ref=${encodeURIComponent(userId.trim())}`;
}

export function extractReferralCodeFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const ref = (params.get('ref') || '').trim();
    if (!ref || !/^[a-zA-Z0-9_-]{3,128}$/.test(ref)) return null;
    return ref;
  } catch {
    return null;
  }
}

export function isPaidModulePage(page: PageId): boolean {
  return PAID_MODULE_PAGES.includes(page);
}

export function hasPaidModuleAccess(params: {
  page: PageId;
  authMode: 'demo' | 'firebase';
  isAdmin: boolean;
  userRole?: UserRole;
  subscriptionLoadState?: SubscriptionLoadState;
  subscription: SubscriptionRecord | null;
  now?: Date;
}): boolean {
  if (!isPaidModulePage(params.page)) return true;
  if (params.isAdmin) return true;
  if (params.userRole === 'parent' && PARENT_CORE_PAGES.includes(params.page)) {
    return true;
  }
  if (
    params.subscriptionLoadState &&
    params.subscriptionLoadState !== 'loaded'
  ) {
    return true;
  }
  if (!params.subscription) return false;
  return !isSubscriptionExpired(params.subscription, params.now);
}
