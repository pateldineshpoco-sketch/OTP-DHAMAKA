import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const DB_BAK_PATH = path.join(DATA_DIR, 'db.json.bak');
const AUTH_ROOT_DIR = path.join(ROOT_DIR, 'auth_info');

const MAX_LOGS = 100;

export const DEFAULT_TEMPLATE = [
  '*{{appName}}* — Verification Code',
  '',
  'Your one-time password (OTP) is:',
  '',
  '{{otp}}',
  '',
  'Valid for *{{expiry}} minutes*.',
  'Do not share this code with anyone.',
].join('\n');

export function getDefaultSettings() {
  return {
    ipAllowlistEnabled: false,
    ipAllowlist: [],
    spintaxEnabled: process.env.BAILEYS_SPINTAX !== 'false',
    recipientCooldownSeconds: Math.max(10, Number(process.env.RECIPIENT_COOLDOWN_SECONDS || 60)),
    minDelayMs: Math.max(500, Number(process.env.BAILEYS_MIN_DELAY_MS || 2500)),
    maxDelayMs: Math.max(1000, Number(process.env.BAILEYS_MAX_DELAY_MS || 7500)),
    maxPerHour: Math.max(1, Number(process.env.BAILEYS_MAX_PER_HOUR || 30)),
    dailyCap: Math.max(1, Number(process.env.BAILEYS_DAILY_CAP || 150)),
  };
}

function getHourKey(date = new Date()) {
  return date.toISOString().slice(0, 13); // YYYY-MM-DDTHH
}

function getDayKey(date = new Date()) {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

function createEmptyCounters() {
  const now = new Date();
  return {
    hourKey: getHourKey(now),
    hourCount: 0,
    dayKey: getDayKey(now),
    dayCount: 0,
    totalSent: 0,
    totalFailed: 0,
  };
}

function makeEmptyDb() {
  return {
    apps: [],
    senders: [],
    rotationState: { lastSenderId: null },
    settings: getDefaultSettings(),
    logs: [],
    createdAt: new Date().toISOString(),
  };
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function normalizeSenderCounters(sender) {
  const now = new Date();
  const hKey = getHourKey(now);
  const dKey = getDayKey(now);
  const c = sender.counters || createEmptyCounters();
  let changed = false;

  if (c.hourKey !== hKey) {
    c.hourKey = hKey;
    c.hourCount = 0;
    changed = true;
  }
  if (c.dayKey !== dKey) {
    c.dayKey = dKey;
    c.dayCount = 0;
    changed = true;
  }
  sender.counters = c;

  // Release cooldown automatically if its timer has elapsed
  if (sender.status === 'cooldown' && sender.cooldownUntil && Date.now() >= Date.parse(sender.cooldownUntil)) {
    sender.cooldownUntil = null;
    if (!sender.paused) {
      sender.status = 'disconnected';
    }
    changed = true;
  }
  return changed;
}

function normalizeAppApiKeys(app) {
  if (Array.isArray(app.apiKeys) && app.apiKeys.length > 0) {
    return app.apiKeys;
  }
  if (app.apiKeyHash) {
    return [
      {
        id: 'key_default',
        name: 'Default Key',
        keyHash: app.apiKeyHash,
        keyPrefix: app.apiKeyPrefix || 'wa_live_••••••••',
        createdAt: app.createdAt || new Date().toISOString(),
        lastUsedAt: app.lastUsedAt || null,
      },
    ];
  }
  return [];
}

function hydrateDb(parsed) {
  const defaults = getDefaultSettings();
  const apps = Array.isArray(parsed?.apps)
    ? parsed.apps.map((app) => ({
        ...app,
        apiKeys: normalizeAppApiKeys(app),
      }))
    : [];
  return {
    apps,
    senders: Array.isArray(parsed?.senders) ? parsed.senders : [],
    rotationState: {
      lastSenderId: parsed?.rotationState?.lastSenderId || null,
    },
    settings: {
      ...defaults,
      ...(parsed?.settings || {}),
      ipAllowlist: Array.isArray(parsed?.settings?.ipAllowlist)
        ? parsed.settings.ipAllowlist.filter((x) => typeof x === 'string' && x.trim())
        : [],
    },
    logs: Array.isArray(parsed?.logs) ? parsed.logs : [],
    createdAt: parsed?.createdAt || new Date().toISOString(),
  };
}

function loadDb() {
  ensureDir(DATA_DIR);
  for (const candidatePath of [DB_PATH, DB_BAK_PATH]) {
    if (!fs.existsSync(candidatePath)) continue;
    try {
      const raw = fs.readFileSync(candidatePath, 'utf8');
      const parsed = JSON.parse(raw);
      return hydrateDb(parsed);
    } catch {
      // try backup file next
    }
  }
  const fresh = makeEmptyDb();
  fs.writeFileSync(DB_PATH, JSON.stringify(fresh, null, 2), 'utf8');
  return fresh;
}

let db = loadDb();

function saveDb() {
  ensureDir(DATA_DIR);
  try {
    if (fs.existsSync(DB_PATH)) {
      fs.copyFileSync(DB_PATH, DB_BAK_PATH);
    }
  } catch {
    // ignore backup copy error
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

// Auto-migrate legacy single-sender auth_info/creds.json into auth_info/<senderId>/
export function migrateLegacySingleSenderIfNeeded() {
  const legacyCreds = path.join(AUTH_ROOT_DIR, 'creds.json');
  if (!fs.existsSync(legacyCreds)) return null;
  if (db.senders.length > 0) return null;

  const senderId = 'sender_primary';
  const targetDir = path.join(AUTH_ROOT_DIR, senderId);
  ensureDir(targetDir);

  for (const entry of fs.readdirSync(AUTH_ROOT_DIR, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const from = path.join(AUTH_ROOT_DIR, entry.name);
    const to = path.join(targetDir, entry.name);
    try {
      fs.renameSync(from, to);
    } catch {
      fs.copyFileSync(from, to);
      fs.unlinkSync(from);
    }
  }

  const migrated = {
    id: senderId,
    label: 'Primary Sender',
    phone: null,
    jid: null,
    status: 'disconnected',
    paused: false,
    cooldownUntil: null,
    lastError: null,
    lastUsedAt: null,
    createdAt: new Date().toISOString(),
    counters: createEmptyCounters(),
  };
  db.senders.push(migrated);
  saveDb();
  return migrated;
}

// ---------- Helpers ----------
export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export function generateApiKey() {
  const token = crypto.randomBytes(24).toString('base64url');
  return `wa_live_${token}`;
}

export function hashApiKey(key) {
  return crypto.createHash('sha256').update(String(key || '')).digest('hex');
}

export function maskApiKey(key) {
  if (!key || key.length < 16) return 'wa_live_••••••••';
  return `${key.slice(0, 12)}••••••••${key.slice(-4)}`;
}

export function verifyApiKeyHash(providedKey, storedHash) {
  if (!providedKey || !storedHash) return false;
  const candidate = Buffer.from(hashApiKey(providedKey), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length <= 4) return '••••';
  const last4 = digits.slice(-4);
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ••••••${last4}`;
  }
  return `+${digits.slice(0, Math.min(2, digits.length - 4))} ••••••${last4}`;
}

// ---------- Settings ----------
export function getSettings() {
  return { ...db.settings };
}

export function updateSettings(input = {}) {
  const next = { ...db.settings };

  if (typeof input.ipAllowlistEnabled === 'boolean') {
    next.ipAllowlistEnabled = input.ipAllowlistEnabled;
  }
  if (Array.isArray(input.ipAllowlist)) {
    next.ipAllowlist = input.ipAllowlist
      .map((item) => String(item || '').trim())
      .filter((item) => item.length > 0 && item.length <= 64)
      .slice(0, 50);
  } else if (typeof input.ipAllowlist === 'string') {
    next.ipAllowlist = input.ipAllowlist
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item.length <= 64)
      .slice(0, 50);
  }
  if (typeof input.spintaxEnabled === 'boolean') {
    next.spintaxEnabled = input.spintaxEnabled;
  }
  if (input.recipientCooldownSeconds !== undefined) {
    const val = Number(input.recipientCooldownSeconds);
    if (Number.isFinite(val)) next.recipientCooldownSeconds = Math.min(Math.max(Math.round(val), 0), 600);
  }
  if (input.minDelayMs !== undefined) {
    const val = Number(input.minDelayMs);
    if (Number.isFinite(val)) next.minDelayMs = Math.min(Math.max(Math.round(val), 0), 30_000);
  }
  if (input.maxDelayMs !== undefined) {
    const val = Number(input.maxDelayMs);
    if (Number.isFinite(val)) next.maxDelayMs = Math.min(Math.max(Math.round(val), next.minDelayMs), 60_000);
  }
  if (next.maxDelayMs < next.minDelayMs) {
    next.maxDelayMs = next.minDelayMs;
  }
  if (input.maxPerHour !== undefined) {
    const val = Number(input.maxPerHour);
    if (Number.isFinite(val)) next.maxPerHour = Math.min(Math.max(Math.round(val), 1), 1000);
  }
  if (input.dailyCap !== undefined) {
    const val = Number(input.dailyCap);
    if (Number.isFinite(val)) next.dailyCap = Math.min(Math.max(Math.round(val), 1), 5000);
  }

  db.settings = next;
  saveDb();
  return getSettings();
}

// ---------- Multi-Sender Pool ----------
export function sanitizeSender(sender) {
  normalizeSenderCounters(sender);
  const c = sender.counters || createEmptyCounters();
  return {
    id: sender.id,
    label: sender.label,
    phone: sender.phone || null,
    status: sender.paused ? 'paused' : sender.status,
    paused: Boolean(sender.paused),
    cooldownUntil: sender.cooldownUntil || null,
    lastError: sender.lastError || null,
    lastUsedAt: sender.lastUsedAt || null,
    createdAt: sender.createdAt,
    hourCount: c.hourCount || 0,
    dayCount: c.dayCount || 0,
    totalSent: c.totalSent || 0,
    totalFailed: c.totalFailed || 0,
  };
}

export function listRawSenders() {
  let dirty = false;
  for (const s of db.senders) {
    if (normalizeSenderCounters(s)) dirty = true;
  }
  if (dirty) saveDb();
  return db.senders;
}

export function listSenders() {
  return listRawSenders().map(sanitizeSender);
}

export function getSenderById(id) {
  const s = db.senders.find((x) => x.id === id) || null;
  if (s && normalizeSenderCounters(s)) saveDb();
  return s;
}

export function createSenderRecord({ label, phone = null }) {
  const cleanLabel = String(label || '').trim().slice(0, 40) || `Sender ${db.senders.length + 1}`;
  const id = `sender_${crypto.randomBytes(6).toString('hex')}`;
  const sender = {
    id,
    label: cleanLabel,
    phone,
    jid: null,
    status: 'disconnected',
    paused: false,
    cooldownUntil: null,
    lastError: null,
    lastUsedAt: null,
    createdAt: new Date().toISOString(),
    counters: createEmptyCounters(),
  };
  db.senders.push(sender);
  saveDb();
  return sender;
}

export function updateSenderRecord(id, patch = {}) {
  const sender = getSenderById(id);
  if (!sender) return null;
  if (patch.label !== undefined) {
    const label = String(patch.label).trim().slice(0, 40);
    if (label) sender.label = label;
  }
  if (patch.phone !== undefined) sender.phone = patch.phone;
  if (patch.jid !== undefined) sender.jid = patch.jid;
  if (patch.status !== undefined) sender.status = patch.status;
  if (typeof patch.paused === 'boolean') {
    sender.paused = patch.paused;
    if (!patch.paused && sender.status === 'paused') {
      sender.status = 'disconnected';
    }
  }
  if (patch.cooldownUntil !== undefined) sender.cooldownUntil = patch.cooldownUntil;
  if (patch.lastError !== undefined) sender.lastError = patch.lastError;
  if (patch.lastUsedAt !== undefined) sender.lastUsedAt = patch.lastUsedAt;
  saveDb();
  return sender;
}

export function recordSenderSendSuccess(id) {
  const sender = getSenderById(id);
  if (!sender) return;
  normalizeSenderCounters(sender);
  sender.counters.hourCount += 1;
  sender.counters.dayCount += 1;
  sender.counters.totalSent += 1;
  sender.lastUsedAt = new Date().toISOString();
  sender.lastError = null;
  db.rotationState.lastSenderId = id;

  const { maxPerHour, dailyCap } = db.settings;
  if (sender.counters.dayCount >= dailyCap) {
    const tomorrow = new Date();
    tomorrow.setUTCHours(24, 0, 0, 0);
    sender.status = 'cooldown';
    sender.cooldownUntil = tomorrow.toISOString();
    sender.lastError = `Daily cap reached (${dailyCap}/${dailyCap})`;
  } else if (sender.counters.hourCount >= maxPerHour) {
    const nextHour = new Date();
    nextHour.setUTCHours(nextHour.getUTCHours() + 1, 0, 0, 0);
    sender.status = 'cooldown';
    sender.cooldownUntil = nextHour.toISOString();
    sender.lastError = `Hourly cap reached (${maxPerHour}/${maxPerHour})`;
  }
  saveDb();
}

export function recordSenderSendFailure(id, reason, { markStatus = null, cooldownMinutes = 0 } = {}) {
  const sender = getSenderById(id);
  if (!sender) return;
  normalizeSenderCounters(sender);
  sender.counters.totalFailed += 1;
  sender.lastError = String(reason || 'Send failed').slice(0, 180);
  if (markStatus) {
    sender.status = markStatus;
  }
  if (cooldownMinutes > 0) {
    sender.status = 'cooldown';
    sender.cooldownUntil = new Date(Date.now() + cooldownMinutes * 60_000).toISOString();
  }
  saveDb();
}

export function deleteSenderRecord(id) {
  const idx = db.senders.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  const [removed] = db.senders.splice(idx, 1);
  if (db.rotationState.lastSenderId === id) {
    db.rotationState.lastSenderId = null;
  }
  saveDb();
  return removed;
}

export function getLastUsedSenderId() {
  return db.rotationState?.lastSenderId || null;
}

// ---------- Apps ----------
export function sanitizeApiKeyMeta(k) {
  return {
    id: k.id,
    name: k.name,
    keyPrefix: k.keyPrefix,
    createdAt: k.createdAt,
    lastUsedAt: k.lastUsedAt || null,
  };
}

export function sanitizeApp(app) {
  const keys = normalizeAppApiKeys(app);
  return {
    id: app.id,
    name: app.name,
    slug: app.slug,
    apiKeyPrefix: keys[0]?.keyPrefix || app.apiKeyPrefix || 'No keys',
    apiKeys: keys.map(sanitizeApiKeyMeta),
    messageTemplate: app.messageTemplate,
    otpLength: app.otpLength,
    otpTtlSeconds: app.otpTtlSeconds,
    otpStyle: app.otpStyle,
    boldOtp: app.boldOtp,
    stats: app.stats || { sent: 0, verified: 0, failed: 0 },
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
    lastUsedAt: app.lastUsedAt || null,
  };
}

export function listApps() {
  return db.apps.map(sanitizeApp);
}

export function getAppById(id) {
  return db.apps.find((a) => a.id === id) || null;
}

export function getAppBySlug(slug) {
  const normalized = slugify(slug);
  return db.apps.find((a) => a.slug === normalized) || null;
}

export function verifyAppApiKey(app, providedKey) {
  if (!app || !providedKey) return null;
  const keys = normalizeAppApiKeys(app);
  for (const k of keys) {
    if (verifyApiKeyHash(providedKey, k.keyHash)) {
      k.lastUsedAt = new Date().toISOString();
      app.apiKeys = keys;
      saveDb();
      return sanitizeApiKeyMeta(k);
    }
  }
  return null;
}

export function findAppByApiKey(apiKey) {
  if (!apiKey) return null;
  for (const app of db.apps) {
    const keys = normalizeAppApiKeys(app);
    for (const k of keys) {
      if (verifyApiKeyHash(apiKey, k.keyHash)) {
        k.lastUsedAt = new Date().toISOString();
        app.apiKeys = keys;
        saveDb();
        return app;
      }
    }
  }
  return null;
}

function normalizeAppConfig(input = {}, fallback = {}) {
  const otpLength = Number(input.otpLength ?? fallback.otpLength ?? 6) === 4 ? 4 : 6;
  const rawTtl = Number(input.otpTtlSeconds ?? fallback.otpTtlSeconds ?? 300);
  const otpTtlSeconds = Number.isFinite(rawTtl)
    ? Math.min(Math.max(Math.round(rawTtl), 60), 1800)
    : 300;
  const allowedStyles = ['spaced_grouped', 'spaced', 'compact'];
  const otpStyle = allowedStyles.includes(input.otpStyle)
    ? input.otpStyle
    : fallback.otpStyle || 'spaced_grouped';
  const boldOtp = typeof input.boldOtp === 'boolean'
    ? input.boldOtp
    : fallback.boldOtp ?? true;
  const rawTemplate = typeof input.messageTemplate === 'string'
    ? input.messageTemplate.trim()
    : fallback.messageTemplate || DEFAULT_TEMPLATE;
  const messageTemplate = (rawTemplate || DEFAULT_TEMPLATE).slice(0, 800);

  return { otpLength, otpTtlSeconds, otpStyle, boldOtp, messageTemplate };
}

export function createApp(input) {
  const name = String(input?.name || '').trim().slice(0, 40);
  if (name.length < 2) {
    const err = new Error('App name must be at least 2 characters.');
    err.status = 400;
    throw err;
  }

  const slug = slugify(input?.slug || name);
  if (slug.length < 2) {
    const err = new Error('Endpoint slug must contain at least 2 letters or numbers.');
    err.status = 400;
    throw err;
  }

  if (db.apps.some((a) => a.slug === slug)) {
    const err = new Error(`An app with endpoint slug "${slug}" already exists.`);
    err.status = 409;
    throw err;
  }

  const rawKey = generateApiKey();
  const keyEntry = {
    id: `key_${crypto.randomBytes(6).toString('hex')}`,
    name: String(input?.keyName || 'Default Key').trim().slice(0, 40) || 'Default Key',
    keyHash: hashApiKey(rawKey),
    keyPrefix: maskApiKey(rawKey),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  };
  const config = normalizeAppConfig(input);
  const now = new Date().toISOString();

  const app = {
    id: crypto.randomUUID(),
    name,
    slug,
    apiKeyHash: keyEntry.keyHash,
    apiKeyPrefix: keyEntry.keyPrefix,
    apiKeys: [keyEntry],
    ...config,
    stats: { sent: 0, verified: 0, failed: 0 },
    createdAt: now,
    updatedAt: now,
    lastUsedAt: null,
  };

  db.apps.unshift(app);
  saveDb();
  return { app: sanitizeApp(app), apiKey: rawKey, key: sanitizeApiKeyMeta(keyEntry) };
}

export function updateApp(id, input) {
  const app = getAppById(id);
  if (!app) {
    const err = new Error('App not found.');
    err.status = 404;
    throw err;
  }

  if (input?.name !== undefined) {
    const name = String(input.name).trim().slice(0, 40);
    if (name.length < 2) {
      const err = new Error('App name must be at least 2 characters.');
      err.status = 400;
      throw err;
    }
    app.name = name;
  }

  if (input?.slug !== undefined) {
    const slug = slugify(input.slug);
    if (slug.length < 2) {
      const err = new Error('Endpoint slug must contain at least 2 letters or numbers.');
      err.status = 400;
      throw err;
    }
    if (db.apps.some((a) => a.slug === slug && a.id !== id)) {
      const err = new Error(`Endpoint slug "${slug}" is already in use.`);
      err.status = 409;
      throw err;
    }
    app.slug = slug;
  }

  Object.assign(app, normalizeAppConfig(input, app));
  app.updatedAt = new Date().toISOString();
  saveDb();
  return sanitizeApp(app);
}

export function createApiKeyForApp(id, keyName) {
  const app = getAppById(id);
  if (!app) {
    const err = new Error('App not found.');
    err.status = 404;
    throw err;
  }
  const keys = normalizeAppApiKeys(app);
  if (keys.length >= 20) {
    const err = new Error('Maximum 20 API keys allowed per app.');
    err.status = 400;
    throw err;
  }

  const rawKey = generateApiKey();
  const cleanName = String(keyName || '').trim().slice(0, 40) || `Key ${keys.length + 1}`;
  const entry = {
    id: `key_${crypto.randomBytes(6).toString('hex')}`,
    name: cleanName,
    keyHash: hashApiKey(rawKey),
    keyPrefix: maskApiKey(rawKey),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  };
  keys.unshift(entry);
  app.apiKeys = keys;
  app.apiKeyHash = keys[0].keyHash;
  app.apiKeyPrefix = keys[0].keyPrefix;
  app.updatedAt = new Date().toISOString();
  saveDb();
  return { app: sanitizeApp(app), apiKey: rawKey, key: sanitizeApiKeyMeta(entry) };
}

export function revokeApiKeyForApp(id, keyId) {
  const app = getAppById(id);
  if (!app) {
    const err = new Error('App not found.');
    err.status = 404;
    throw err;
  }
  const keys = normalizeAppApiKeys(app);
  const idx = keys.findIndex((k) => k.id === keyId);
  if (idx === -1) {
    const err = new Error('API key not found.');
    err.status = 404;
    throw err;
  }
  const [removed] = keys.splice(idx, 1);
  app.apiKeys = keys;
  app.apiKeyHash = keys[0]?.keyHash || '';
  app.apiKeyPrefix = keys[0]?.keyPrefix || 'No keys';
  app.updatedAt = new Date().toISOString();
  saveDb();
  return { app: sanitizeApp(app), removedKey: sanitizeApiKeyMeta(removed) };
}

export function rotateApiKey(id) {
  const app = getAppById(id);
  if (!app) {
    const err = new Error('App not found.');
    err.status = 404;
    throw err;
  }

  const rawKey = generateApiKey();
  const entry = {
    id: `key_${crypto.randomBytes(6).toString('hex')}`,
    name: 'Default Key',
    keyHash: hashApiKey(rawKey),
    keyPrefix: maskApiKey(rawKey),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  };
  app.apiKeys = [entry];
  app.apiKeyHash = entry.keyHash;
  app.apiKeyPrefix = entry.keyPrefix;
  app.updatedAt = new Date().toISOString();
  saveDb();
  return { app: sanitizeApp(app), apiKey: rawKey, key: sanitizeApiKeyMeta(entry) };
}

export function deleteApp(id) {
  const idx = db.apps.findIndex((a) => a.id === id);
  if (idx === -1) {
    const err = new Error('App not found.');
    err.status = 404;
    throw err;
  }
  const [removed] = db.apps.splice(idx, 1);
  saveDb();
  return sanitizeApp(removed);
}

export function recordAppStat(id, field) {
  const app = getAppById(id);
  if (!app) return;
  if (!app.stats) app.stats = { sent: 0, verified: 0, failed: 0 };
  if (field in app.stats) {
    app.stats[field] += 1;
  }
  app.lastUsedAt = new Date().toISOString();
  saveDb();
}

// ---------- Logs ----------
export function addLog({ appId = null, appName = 'Gateway', event, status, phone = '', detail = '', senderLabel = '' }) {
  const entry = {
    id: crypto.randomUUID(),
    ts: new Date().toISOString(),
    appId,
    appName,
    event,
    status,
    phone: phone ? maskPhone(phone) : '',
    senderLabel: String(senderLabel || '').slice(0, 40),
    detail: String(detail || '').slice(0, 140),
  };
  db.logs.unshift(entry);
  if (db.logs.length > MAX_LOGS) {
    db.logs = db.logs.slice(0, MAX_LOGS);
  }
  saveDb();
  return entry;
}

export function listLogs(limit = 50) {
  return db.logs.slice(0, limit);
}

export function getSummaryStats() {
  const totals = db.apps.reduce(
    (acc, a) => {
      acc.sent += a.stats?.sent || 0;
      acc.verified += a.stats?.verified || 0;
      acc.failed += a.stats?.failed || 0;
      return acc;
    },
    { sent: 0, verified: 0, failed: 0 }
  );
  const authDenied = db.logs.filter((l) => l.event === 'invalid_key').length;
  const senders = listSenders();
  return {
    appsCount: db.apps.length,
    sendersTotal: senders.length,
    sendersActive: senders.filter((s) => s.status === 'active').length,
    ...totals,
    authDenied,
  };
}
