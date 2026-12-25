import crypto from 'node:crypto';
import { DEFAULT_TEMPLATE } from './store.js';

const DEFAULT_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);

// In-memory store keyed by `${appId}:${phone}` -> { hash, expiresAt, attempts }
const otpStore = new Map();
// Recipient cooldown keyed by normalized phone -> nextAllowedTimestamp
const recipientCooldowns = new Map();

const FOOTNOTE_VARIATIONS = [
  'Do not share this code with anyone.',
  'Please keep this verification code private.',
  'For your security, never share this OTP.',
  'If you did not request this, you can safely ignore this message.',
];

const INTRO_VARIATIONS = [
  'Your one-time password (OTP) is:',
  'Here is your verification code:',
  'Use this one-time code to continue:',
];

setInterval(() => {
  const now = Date.now();
  for (const [key, record] of otpStore.entries()) {
    if (record.expiresAt <= now) otpStore.delete(key);
  }
  for (const [phone, until] of recipientCooldowns.entries()) {
    if (until <= now) recipientCooldowns.delete(phone);
  }
}, 60_000).unref();

export function normalizePhone(raw) {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function generateOtp(length = 6) {
  const len = Number(length) === 4 ? 4 : 6;
  const max = 10 ** len;
  const min = 10 ** (len - 1);
  return String(crypto.randomInt(min, max));
}

export function formatOtpValue(otp, style = 'spaced_grouped', bold = true) {
  const clean = String(otp || '');
  let formatted = clean;

  if (style === 'spaced_grouped') {
    if (clean.length === 6) {
      formatted = `${clean.slice(0, 3).split('').join(' ')}  ${clean.slice(3).split('').join(' ')}`;
    } else if (clean.length === 4) {
      formatted = `${clean.slice(0, 2).split('').join(' ')}  ${clean.slice(2).split('').join(' ')}`;
    } else {
      formatted = clean.split('').join(' ');
    }
  } else if (style === 'spaced') {
    formatted = clean.split('').join(' ');
  } else {
    formatted = clean;
  }

  return bold ? `*${formatted}*` : formatted;
}

function pickRandom(items) {
  return items[crypto.randomInt(0, items.length)];
}

// Resolve inline {opt1|opt2|opt3} spin-tax blocks
function applyInlineSpintax(text) {
  return text.replace(/\{([^{}]+)\}/g, (match, group) => {
    if (!group.includes('|')) return match;
    const options = group.split('|').map((s) => s.trim()).filter(Boolean);
    if (options.length === 0) return match;
    return pickRandom(options);
  });
}

export function renderOtpMessage({
  template,
  appName,
  otp,
  ttlSeconds = 300,
  otpStyle = 'spaced_grouped',
  boldOtp = true,
  spintaxEnabled = false,
}) {
  let body = (template || DEFAULT_TEMPLATE).trim();
  const formattedOtp = formatOtpValue(otp, otpStyle, boldOtp);
  const expiryMinutes = Math.max(1, Math.round(ttlSeconds / 60));

  if (spintaxEnabled) {
    body = applyInlineSpintax(body);
    // Subtle anti-fingerprint variation on standard default phrases
    if (body.includes('Your one-time password (OTP) is:')) {
      body = body.replace('Your one-time password (OTP) is:', pickRandom(INTRO_VARIATIONS));
    }
    if (body.includes('Do not share this code with anyone.')) {
      body = body.replace('Do not share this code with anyone.', pickRandom(FOOTNOTE_VARIATIONS));
    }
  }

  return body
    .replaceAll('{{appName}}', String(appName || 'App'))
    .replaceAll('{{otp}}', formattedOtp)
    .replaceAll('{{expiry}}', String(expiryMinutes));
}

export function checkRecipientCooldown(phone, cooldownSeconds = 60) {
  if (cooldownSeconds <= 0) return { limited: false, retryAfter: 0 };
  const until = recipientCooldowns.get(phone);
  if (until && until > Date.now()) {
    return {
      limited: true,
      retryAfter: Math.ceil((until - Date.now()) / 1000),
    };
  }
  return { limited: false, retryAfter: 0 };
}

export function startRecipientCooldown(phone, cooldownSeconds = 60) {
  if (cooldownSeconds <= 0) return;
  recipientCooldowns.set(phone, Date.now() + cooldownSeconds * 1000);
}

function hashOtp(appId, phone, otp) {
  return crypto.createHash('sha256').update(`${appId}:${phone}:${otp}`).digest('hex');
}

function verifyHash(a, b) {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function saveOtp(appId, phone, otp, ttlSeconds = 300) {
  const key = `${appId}:${phone}`;
  const expiresAt = Date.now() + ttlSeconds * 1000;
  otpStore.set(key, {
    hash: hashOtp(appId, phone, otp),
    expiresAt,
    attempts: 0,
  });
  return expiresAt;
}

export function verifyOtp(appId, phone, otp, maxAttempts = DEFAULT_MAX_ATTEMPTS) {
  const key = `${appId}:${phone}`;
  const record = otpStore.get(key);
  if (!record) {
    return { ok: false, status: 400, error: 'OTP not found or already used.' };
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(key);
    return { ok: false, status: 400, error: 'OTP expired. Request a new one.' };
  }
  if (record.attempts >= maxAttempts) {
    otpStore.delete(key);
    return { ok: false, status: 429, error: 'Too many invalid attempts. Request a new OTP.' };
  }

  record.attempts += 1;
  const candidate = hashOtp(appId, phone, otp);
  if (!verifyHash(record.hash, candidate)) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid OTP.',
      attemptsLeft: Math.max(0, maxAttempts - record.attempts),
    };
  }

  otpStore.delete(key);
  return { ok: true };
}
