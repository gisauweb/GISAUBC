import rateLimit from "express-rate-limit";

// General: 1000 requests per minute per IP (high because a whole campus can share one IP)
export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});

// Sensitive: 10 requests per 15 minutes per IP (GET /auth/google and /auth/callback)
export const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts, please try again later." },
});

// Auth read: 60 requests per minute per IP (/members)
export const authReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});

// shortcut: memory store is per serverless instance on Vercel; limits are approximate.
// Event signups and membership registration, per user. Use after requireAuth.
export const registrationWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user!.sub,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts, please try again later." },
});

// shortcut: per-user so campus NAT users don't share a budget; memory store, approximate on Vercel.
export const registrationReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  keyGenerator: (req) => req.user!.sub,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});
