import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { OtpStyle } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const TEMPLATE_PRESETS: Record<'clean' | 'minimal' | 'strict', string> = {
  clean: [
    '*{{appName}}* — Verification Code',
    '',
    'Your one-time password (OTP) is:',
    '',
    '{{otp}}',
    '',
    'Valid for *{{expiry}} minutes*.',
    'Do not share this code with anyone.',
  ].join('\n'),
  minimal: [
    '{{otp}} is your *{{appName}}* login code.',
    '',
    'Expires in {{expiry}} minutes.',
  ].join('\n'),
  strict: [
    '*Security Notice — {{appName}}*',
    '',
    'Use the verification code below to sign in:',
    '',
    '{{otp}}',
    '',
    'This code expires in *{{expiry}} minutes*. If you did not request this, ignore this message and never share it with anyone.',
  ].join('\n'),
};

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export function formatSampleOtp(length: number, style: OtpStyle, bold: boolean): string {
  const raw = length === 4 ? '4829' : '482915';
  let formatted = raw;
  if (style === 'spaced_grouped') {
    formatted = raw.length === 6 ? '4 8 2  9 1 5' : '4 8  2 9';
  } else if (style === 'spaced') {
    formatted = raw.split('').join(' ');
  }
  return bold ? `*${formatted}*` : formatted;
}

export function mergeTemplate(opts: {
  template: string;
  appName: string;
  otpLength: number;
  otpStyle: OtpStyle;
  boldOtp: boolean;
  ttlSeconds: number;
}): string {
  const mins = Math.max(1, Math.round((opts.ttlSeconds || 300) / 60));
  const otpToken = formatSampleOtp(opts.otpLength, opts.otpStyle, opts.boldOtp);
  return (opts.template || TEMPLATE_PRESETS.clean)
    .replaceAll('{{appName}}', opts.appName || 'MyApp')
    .replaceAll('{{otp}}', otpToken)
    .replaceAll('{{expiry}}', String(mins));
}

export function formatClockTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function buildCurlSnippets(baseUrl: string, slug: string, apiKey = '<YOUR_API_KEY>') {
  const sendUrl = `${baseUrl}/api/v1/apps/${slug}/send-otp`;
  const verifyUrl = `${baseUrl}/api/v1/apps/${slug}/verify-otp`;
  return {
    sendCurl: [
      `curl -X POST "${sendUrl}" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -H "x-api-key: ${apiKey}" \\`,
      `  -d '{"phone": "9876543210"}'`,
    ].join('\n'),
    verifyCurl: [
      `curl -X POST "${verifyUrl}" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -H "x-api-key: ${apiKey}" \\`,
      `  -d '{"phone": "9876543210", "otp": "123456"}'`,
    ].join('\n'),
  };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export const EVENT_META: Record<string, { label: string; tone: 'ok' | 'warn' | 'err' | 'neutral' }> = {
  otp_sent: { label: 'OTP Sent', tone: 'ok' },
  otp_verified: { label: 'Verified', tone: 'ok' },
  send_failed: { label: 'Send Failed', tone: 'err' },
  verify_failed: { label: 'Verify Failed', tone: 'warn' },
  invalid_key: { label: 'Blocked Key', tone: 'err' },
  ip_blocked: { label: 'IP Blocked', tone: 'err' },
  admin_login: { label: 'Admin Login', tone: 'ok' },
  admin_login_failed: { label: 'Bad Login', tone: 'err' },
  settings_updated: { label: 'Settings', tone: 'neutral' },
  app_created: { label: 'App Created', tone: 'neutral' },
  app_updated: { label: 'App Updated', tone: 'neutral' },
  app_deleted: { label: 'App Deleted', tone: 'warn' },
  key_rotated: { label: 'Key Rotated', tone: 'warn' },
  key_created: { label: 'Key Created', tone: 'ok' },
  key_revoked: { label: 'Key Revoked', tone: 'warn' },
  pairing_requested: { label: 'Pairing Code', tone: 'neutral' },
  sender_paused: { label: 'Paused', tone: 'warn' },
  sender_resumed: { label: 'Resumed', tone: 'ok' },
  sender_banned: { label: 'Banned', tone: 'err' },
  sender_failover: { label: 'Failover', tone: 'warn' },
  disconnected: { label: 'Disconnected', tone: 'warn' },
};
