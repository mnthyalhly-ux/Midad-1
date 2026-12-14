import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

type PlanId = 'monthly' | 'annual';

const PLAN_PRICING: Record<PlanId, { amount: number; durationDays: number }> = {
  monthly: { amount: 500, durationDays: 30 },
  annual: { amount: 4000, durationDays: 365 },
};

function loadProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId || '';
  } catch {
    return '';
  }
}

const projectId = loadProjectId();
const adminApp = getApps().length
  ? getApp()
  : initializeApp(projectId && projectId !== 'remixed-project-id' ? { projectId } : {});
const adminAuth = getAuth(adminApp);

function getChargilyConfig() {
  const apiKey = (process.env.CHARGILY_API_KEY || '').trim();
  const explicitMode = (process.env.CHARGILY_MODE || '').trim().toLowerCase();
  const isLive = explicitMode === 'live' || apiKey.startsWith('live_');
  const baseUrl = isLive ? 'https://pay.chargily.net/api/v2' : 'https://pay.chargily.net/test/api/v2';
  const webhookSecret = (process.env.CHARGILY_WEBHOOK_SECRET || apiKey).trim();
  return {
    configured: apiKey.length > 0,
    apiKey,
    mode: isLive ? ('live' as const) : ('test' as const),
    baseUrl,
    webhookSecret,
  };
}

function isAllowedRedirectUrl(candidate: unknown, req: Request): candidate is string {
  if (typeof candidate !== 'string' || candidate.length > 512) return false;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const allowedHosts = new Set<string>();
    const reqHost = req.headers['x-forwarded-host'] || req.headers.host;
    if (typeof reqHost === 'string') {
      allowedHosts.add(reqHost.split(',')[0].trim().toLowerCase());
    }
    if (process.env.APP_URL) {
      try {
        allowedHosts.add(new URL(process.env.APP_URL).host.toLowerCase());
      } catch {
        // ignore invalid APP_URL
      }
    }
    allowedHosts.add('localhost:3000');
    allowedHosts.add('127.0.0.1:3000');
    return allowedHosts.has(parsed.host.toLowerCase());
  } catch {
    return false;
  }
}

interface AuthedRequest extends Request {
  uid?: string;
  userEmail?: string | null;
}

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!projectId || projectId === 'remixed-project-id') {
    res.status(500).json({
      code: 'SERVER_FIREBASE_NOT_CONFIGURED',
      error: 'الخادم غير مضبوط بمعرّف مشروع Firebase صالح.',
    });
    return;
  }

  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({
      code: 'AUTH_TOKEN_MISSING',
      error: 'رمز المصادقة (Authorization: Bearer token) غير موجود في الطلب.',
      projectId,
    });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      code: 'AUTH_TOKEN_MISSING',
      error: 'رمز المصادقة فارغ في ترويسة الطلب.',
      projectId,
    });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        error: 'يرجى تأكيد البريد الإلكتروني أولًا قبل إتمام الاشتراك.',
        projectId,
      });
      return;
    }
    req.uid = decoded.uid;
    req.userEmail = decoded.email ?? null;
    next();
  } catch (err) {
    const errCode = (err as { code?: string })?.code || 'auth/invalid-token';
    const errMsg = err instanceof Error ? err.message : '';
    let error = 'تعذر التحقق من رمز مصادقة Firebase على الخادم.';
    if (errCode === 'auth/id-token-expired') {
      error = 'انتهت صلاحية رمز مصادقة Firebase (ID Token). يرجى تحديث الجلسة وإعادة المحاولة.';
    } else if (errCode === 'auth/id-token-revoked') {
      error = 'تم إلغاء جلسة المصادقة. يرجى تسجيل الدخول من جديد.';
    } else if (errMsg.includes('audience') || errMsg.includes('iss')) {
      error = `عدم تطابق مشروع Firebase بين التطبيق والخادم (${projectId}).`;
    } else {
      error = `رمز مصادقة Firebase غير صالح (${errCode}).`;
    }
    res.status(401).json({
      code: errCode,
      error,
      projectId,
    });
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  // Webhook route uses raw body for HMAC-SHA256 verification
  app.post(
    '/api/chargily/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    (req: Request, res: Response) => {
      const cfg = getChargilyConfig();
      if (!cfg.webhookSecret) {
        res.status(503).json({ error: 'Chargily Pay webhook secret is not configured.' });
        return;
      }
      const signature = String(req.headers.signature || '');
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      const computed = crypto.createHmac('sha256', cfg.webhookSecret).update(rawBody).digest('hex');

      const sigBuf = Buffer.from(signature, 'utf8');
      const compBuf = Buffer.from(computed, 'utf8');
      if (sigBuf.length !== compBuf.length || !crypto.timingSafeEqual(sigBuf, compBuf)) {
        res.status(403).json({ error: 'Invalid webhook signature.' });
        return;
      }

      res.status(200).json({ received: true });
    }
  );

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/chargily/config', (_req: Request, res: Response) => {
    const cfg = getChargilyConfig();
    res.json({
      configured: cfg.configured,
      mode: cfg.mode,
      firebaseProjectId: projectId,
    });
  });

  app.post(
    '/api/chargily/checkout',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const cfg = getChargilyConfig();
      if (!cfg.configured) {
        res.status(503).json({
          code: 'CHARGILY_NOT_CONFIGURED',
          error: 'Chargily Pay API key (CHARGILY_API_KEY) is not configured on the server.',
        });
        return;
      }

      const body = req.body as {
        plan?: unknown;
        successUrl?: unknown;
        failureUrl?: unknown;
        locale?: unknown;
      };

      if (body.plan !== 'monthly' && body.plan !== 'annual') {
        res.status(400).json({ error: 'Invalid subscription plan.' });
        return;
      }

      const plan: PlanId = body.plan;
      const pricing = PLAN_PRICING[plan];
      const reqProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0];
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0];
      const fallbackOrigin = `${reqProto}://${reqHost}`;

      const successUrl = isAllowedRedirectUrl(body.successUrl, req)
        ? body.successUrl
        : `${fallbackOrigin}/?chargily_status=success&plan=${plan}`;
      const failureUrl = isAllowedRedirectUrl(body.failureUrl, req)
        ? body.failureUrl
        : `${fallbackOrigin}/?chargily_status=failed&plan=${plan}`;
      const locale = body.locale === 'fr' || body.locale === 'en' ? body.locale : 'ar';

      try {
        const response = await fetch(`${cfg.baseUrl}/checkouts`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: pricing.amount,
            currency: 'dzd',
            success_url: successUrl,
            failure_url: failureUrl,
            locale,
            pass_fees_to_customer: false,
            metadata: {
              userId: req.uid,
              plan,
            },
          }),
        });

        const data = (await response.json()) as {
          id?: string;
          checkout_url?: string;
          status?: string;
          message?: string;
          errors?: Record<string, unknown>;
        };

        if (!response.ok || !data.id || !data.checkout_url) {
          res.status(response.status >= 400 ? response.status : 502).json({
            error: data.message || 'Failed to create Chargily Pay checkout session.',
          });
          return;
        }

        res.json({
          checkoutId: data.id,
          checkoutUrl: data.checkout_url,
          amount: pricing.amount,
          currency: 'DZD',
          plan,
          mode: cfg.mode,
        });
      } catch {
        res.status(502).json({ error: 'Unable to reach Chargily Pay API.' });
      }
    }
  );

  app.get(
    '/api/chargily/checkout/:checkoutId',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const cfg = getChargilyConfig();
      if (!cfg.configured) {
        res.status(503).json({
          code: 'CHARGILY_NOT_CONFIGURED',
          error: 'Chargily Pay API key (CHARGILY_API_KEY) is not configured on the server.',
        });
        return;
      }

      const checkoutId = String(req.params.checkoutId || '').trim();
      if (!/^[a-zA-Z0-9_-]{6,80}$/.test(checkoutId)) {
        res.status(400).json({ error: 'Invalid checkout ID format.' });
        return;
      }

      try {
        const response = await fetch(`${cfg.baseUrl}/checkouts/${encodeURIComponent(checkoutId)}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
          },
        });

        const data = (await response.json()) as {
          id?: string;
          amount?: number;
          currency?: string;
          status?: string;
          metadata?: { userId?: string; plan?: string };
          message?: string;
        };

        if (!response.ok || !data.id) {
          res.status(response.status >= 400 ? response.status : 502).json({
            error: data.message || 'Unable to verify Chargily Pay checkout.',
          });
          return;
        }

        if (data.metadata?.userId && data.metadata.userId !== req.uid) {
          res.status(403).json({ error: 'Checkout session does not belong to current user.' });
          return;
        }

        const plan: PlanId = data.metadata?.plan === 'annual' || Number(data.amount) === 4000 ? 'annual' : 'monthly';
        const price = PLAN_PRICING[plan].amount;

        res.json({
          paid: data.status === 'paid',
          status: data.status || 'pending',
          paymentId: data.id,
          plan,
          price,
          currency: 'DZD',
        });
      } catch {
        res.status(502).json({ error: 'Unable to verify Chargily Pay checkout.' });
      }
    }
  );

  // Mount Vite in dev, or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
