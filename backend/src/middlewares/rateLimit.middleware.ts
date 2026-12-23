import type { Request } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const common = { standardHeaders: 'draft-8', legacyHeaders: false } as const;
const loginMessage = { message: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.' };

/** 10 wrong passwords per account and address. Successful logins are not counted. */
export const loginAccountLimiter = rateLimit({
  ...common,
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req: Request) =>
    `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '').trim().toLowerCase()}`,
  message: loginMessage,
});

/** 50 wrong passwords per address, whatever the account. */
export const loginIpLimiter = rateLimit({
  ...common,
  windowMs: FIFTEEN_MINUTES,
  limit: 50,
  skipSuccessfulRequests: true,
  message: loginMessage,
});

/** Public tracking: one search uses 2 requests (result + live updates). */
export const trackingLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 60,
  message: { message: 'Trop de recherches. Réessayez dans une minute.' },
});
