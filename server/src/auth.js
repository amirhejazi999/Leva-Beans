import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { get, mapUser } from './db.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const IS_PROD = process.env.NODE_ENV === 'production';
const WEAK = new Set(['dev-secret-change-me', 'change-me-in-production', 'secret', 'changeme', 'jwt-secret']);

// Fail fast at import time: a weak secret in production means anyone can forge admin tokens.
if (IS_PROD) {
  if (WEAK.has(SECRET) || SECRET.length < 32) {
    throw new Error(
      `JWT_SECRET is missing or too weak for production (got ${SECRET.length} chars). ` +
      'Set a random value of at least 32 characters, e.g. ' +
      `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`,
    );
  }
} else if (WEAK.has(SECRET) || SECRET.length < 32) {
  console.warn('[auth] JWT_SECRET is a dev placeholder or shorter than 32 chars — fine locally, not for production.');
}

export const signToken = user => jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: '30d' });

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(pw, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  if (expected.length !== 64) return false;
  const test = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(test, expected);
}

/** Attaches req.user when a valid bearer token is present; never rejects. */
export function optionalAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (token) {
    try {
      const payload = jwt.verify(token, SECRET);
      req.user = mapUser(get('SELECT * FROM users WHERE id = ?', payload.sub));
    } catch { /* invalid token → anonymous */ }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'برای ادامه وارد حساب کاربری شوید.' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'ورود لازم است.' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'دسترسی مدیر لازم است.' });
  next();
}

/** Normalises Iranian mobile numbers to 09xxxxxxxxx, or returns null. */
export function normalizePhone(input) {
  if (!input) return null;
  let s = String(input).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  s = s.replace(/[^\d+]/g, '');
  if (s.startsWith('+98')) s = '0' + s.slice(3);
  else if (s.startsWith('0098')) s = '0' + s.slice(4);
  else if (s.startsWith('98') && s.length === 12) s = '0' + s.slice(2);
  else if (s.startsWith('9') && s.length === 10) s = '0' + s;
  return /^09\d{9}$/.test(s) ? s : null;
}