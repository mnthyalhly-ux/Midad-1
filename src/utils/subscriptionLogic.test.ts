import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReferralLink,
  calculateReferralCommission,
  canRequestWithdrawal,
  computeSubscriptionWindow,
  extractReferralCodeFromSearch,
  hasPaidModuleAccess,
  isSubscriptionExpired,
  normalizeSubscriptionRecord,
  SUBSCRIPTION_PLANS,
  WITHDRAWAL_MINIMUM_DZD,
} from './subscriptionLogic';
import type { SubscriptionRecord } from '../types/edu';

test('subscription pricing and durations match 500 DZD / 30d and 4000 DZD / 365d', () => {
  assert.equal(SUBSCRIPTION_PLANS.monthly.priceDzd, 500);
  assert.equal(SUBSCRIPTION_PLANS.monthly.durationDays, 30);
  assert.equal(SUBSCRIPTION_PLANS.annual.priceDzd, 4000);
  assert.equal(SUBSCRIPTION_PLANS.annual.durationDays, 365);

  const start = new Date('2026-01-01T00:00:00.000Z');
  const monthly = computeSubscriptionWindow('monthly', start);
  assert.equal(monthly.currency, 'DZD');
  assert.equal(monthly.price, 500);
  assert.equal(monthly.status, 'active');
  assert.equal(monthly.endDate, '2026-01-31T00:00:00.000Z');

  const annual = computeSubscriptionWindow('annual', start);
  assert.equal(annual.currency, 'DZD');
  assert.equal(annual.price, 4000);
  assert.equal(annual.status, 'active');
  assert.equal(annual.endDate, '2027-01-01T00:00:00.000Z');
});

test('subscription expiry marks status as expired and blocks paid modules', () => {
  const sub: SubscriptionRecord = {
    id: 'pay-1',
    userId: 'user-1',
    plan: 'monthly',
    price: 500,
    currency: 'DZD',
    status: 'active',
    startDate: '2026-01-01T00:00:00.000Z',
    endDate: '2026-01-31T00:00:00.000Z',
    paymentId: 'pay-1',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const beforeEnd = new Date('2026-01-20T00:00:00.000Z');
  assert.equal(isSubscriptionExpired(sub, beforeEnd), false);
  assert.equal(
    hasPaidModuleAccess({
      page: 'reports',
      authMode: 'firebase',
      isAdmin: false,
      subscription: sub,
      now: beforeEnd,
    }),
    true
  );

  const afterEnd = new Date('2026-02-01T00:00:00.000Z');
  assert.equal(isSubscriptionExpired(sub, afterEnd), true);
  assert.equal(normalizeSubscriptionRecord(sub, afterEnd).status, 'expired');
  assert.equal(
    hasPaidModuleAccess({
      page: 'reports',
      authMode: 'firebase',
      isAdmin: false,
      subscription: sub,
      now: afterEnd,
    }),
    false
  );
  // Subscriptions & commission pages stay accessible when expired so user can renew
  assert.equal(
    hasPaidModuleAccess({
      page: 'subscriptions',
      authMode: 'firebase',
      isAdmin: false,
      subscription: sub,
      now: afterEnd,
    }),
    true
  );
  // Admin always retains access
  assert.equal(
    hasPaidModuleAccess({
      page: 'reports',
      authMode: 'firebase',
      isAdmin: true,
      subscription: sub,
      now: afterEnd,
    }),
    true
  );
  // Missing subscription blocks paid modules (no demo-mode bypass)
  assert.equal(
    hasPaidModuleAccess({
      page: 'reports',
      authMode: 'demo',
      isAdmin: false,
      subscription: null,
      now: beforeEnd,
    }),
    false
  );
  assert.equal(
    hasPaidModuleAccess({
      page: 'reports',
      authMode: 'firebase',
      isAdmin: false,
      subscription: null,
      now: beforeEnd,
    }),
    false
  );
});

test('parent core pages remain accessible without subscription and failed/loading checks do not lock pages', () => {
  const parentCorePages = [
    'dashboard',
    'timetable',
    'attendance',
    'assignments',
    'calendar',
    'announcements',
    'files',
  ] as const;

  for (const page of parentCorePages) {
    assert.equal(
      hasPaidModuleAccess({
        page,
        authMode: 'firebase',
        isAdmin: false,
        userRole: 'parent',
        subscriptionLoadState: 'loaded',
        subscription: null,
      }),
      true
    );
  }

  for (const state of ['idle', 'loading', 'error'] as const) {
    assert.equal(
      hasPaidModuleAccess({
        page: 'reports',
        authMode: 'firebase',
        isAdmin: false,
        userRole: 'teacher',
        subscriptionLoadState: state,
        subscription: null,
      }),
      true
    );
  }

  assert.equal(
    hasPaidModuleAccess({
      page: 'reports',
      authMode: 'firebase',
      isAdmin: false,
      userRole: 'teacher',
      subscriptionLoadState: 'loaded',
      subscription: null,
    }),
    false
  );
});

test('referral commission and 3000 DZD withdrawal threshold rules', () => {
  assert.equal(calculateReferralCommission('monthly'), 200);
  assert.equal(calculateReferralCommission('annual'), 700);
  assert.equal(WITHDRAWAL_MINIMUM_DZD, 3000);

  assert.equal(canRequestWithdrawal(0), false);
  assert.equal(canRequestWithdrawal(2999), false);
  assert.equal(canRequestWithdrawal(3000), true);
  assert.equal(canRequestWithdrawal(3500, 3000), true);
  assert.equal(canRequestWithdrawal(3500, 2500), false);
  assert.equal(canRequestWithdrawal(3500, 4000), false);
});

test('referral link builder and query parser handle valid and invalid refs', () => {
  const link = buildReferralLink('https://edu.example.com/', 'uid_123');
  assert.equal(link, 'https://edu.example.com/?ref=uid_123');
  assert.equal(extractReferralCodeFromSearch('?ref=uid_123&lang=ar'), 'uid_123');
  assert.equal(extractReferralCodeFromSearch('?ref=<script>'), null);
  assert.equal(extractReferralCodeFromSearch(''), null);
});
