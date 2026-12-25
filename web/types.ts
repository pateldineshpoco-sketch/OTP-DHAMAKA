export type OtpStyle = 'spaced_grouped' | 'spaced' | 'compact';

export type ViewId = 'overview' | 'auth' | 'apps' | 'test' | 'docs';

export type SenderState =
  | 'active'
  | 'cooldown'
  | 'paused'
  | 'connecting'
  | 'awaiting_code'
  | 'disconnected'
  | 'banned';

export interface AppStats {
  sent: number;
  verified: number;
  failed: number;
}

export interface AppApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface OtpApp {
  id: string;
  name: string;
  slug: string;
  apiKeyPrefix: string;
  apiKeys: AppApiKey[];
  messageTemplate: string;
  otpLength: 4 | 6;
  otpTtlSeconds: number;
  otpStyle: OtpStyle;
  boldOtp: boolean;
  stats: AppStats;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
}

export interface AppPayload {
  name: string;
  slug: string;
  otpLength: 4 | 6;
  otpTtlSeconds: number;
  otpStyle: OtpStyle;
  boldOtp: boolean;
  messageTemplate: string;
}

export interface SenderInfo {
  id: string;
  label: string;
  phone: string | null;
  status: SenderState;
  paused: boolean;
  ready: boolean;
  hasSession: boolean;
  pairingCode: string | null;
  pairingPhone: string | null;
  cooldownUntil: string | null;
  lastError: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  hourCount: number;
  dayCount: number;
  totalSent: number;
  totalFailed: number;
  maxPerHour: number;
  dailyCap: number;
}

export interface SenderPoolSnapshot {
  provider: 'baileys' | 'meta' | 'dev';
  ready: boolean;
  activeCount: number;
  cooldownCount: number;
  bannedCount: number;
  totalCount: number;
  rotationMode: string;
  senders: SenderInfo[];
}

export interface WhatsAppStatus {
  provider: 'baileys' | 'meta' | 'dev';
  status: string;
  ready: boolean;
  activeCount: number;
  totalCount: number;
  cooldownCount: number;
  bannedCount: number;
  rotationMode: string;
}

export interface GatewaySettings {
  ipAllowlistEnabled: boolean;
  ipAllowlist: string[];
  spintaxEnabled: boolean;
  recipientCooldownSeconds: number;
  minDelayMs: number;
  maxDelayMs: number;
  maxPerHour: number;
  dailyCap: number;
}

export interface SummaryStats {
  appsCount: number;
  sendersTotal: number;
  sendersActive: number;
  sent: number;
  verified: number;
  failed: number;
  authDenied: number;
}

export interface ActivityLog {
  id: string;
  ts: string;
  appId: string | null;
  appName: string;
  senderLabel?: string;
  event: string;
  status: 'ok' | 'warn' | 'err';
  phone: string;
  detail: string;
}

export interface OverviewResponse {
  ok: boolean;
  baseUrl: string;
  passwordProtected: boolean;
  defaultTemplate: string;
  whatsapp: WhatsAppStatus;
  pool: SenderPoolSnapshot;
  settings: GatewaySettings;
  stats: SummaryStats;
  apps: OtpApp[];
  logs: ActivityLog[];
}

export interface AuthStatusResponse {
  ok: boolean;
  required: boolean;
  authenticated: boolean;
  productionMissingPassword: boolean;
}
