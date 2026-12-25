import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Send, ShieldCheck } from 'lucide-react';
import { WhatsAppPreview } from '../components/WhatsAppPreview';
import { ApiError, apiRequest } from '../lib/api';
import { cn } from '../lib/utils';
import type { OtpApp } from '../types';

interface TestConsoleViewProps {
  apps: OtpApp[];
  selectedAppId: string;
  onSelectApp: (id: string) => void;
  onCreateApp: () => void;
  onActivityChanged: () => void;
}

export function TestConsoleView({
  apps,
  selectedAppId,
  onSelectApp,
  onCreateApp,
  onActivityChanged,
}: TestConsoleViewProps) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [sendMsg, setSendMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [lastStatus, setLastStatus] = useState('—');
  const [lastResponse, setLastResponse] = useState<string>('{ "ready": true }');

  useEffect(() => {
    if (!apps.length) return;
    if (!apps.some((a) => a.id === selectedAppId)) {
      onSelectApp(apps[0].id);
    }
  }, [apps, selectedAppId, onSelectApp]);

  const activeApp = apps.find((a) => a.id === selectedAppId) || apps[0] || null;

  if (!activeApp) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center">
        <div className="grid size-12 place-items-center rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-500">
          <Send className="size-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-[17px] font-semibold text-zinc-900">No app selected</h2>
        <p className="mt-1.5 max-w-sm text-[13.5px] text-zinc-500 text-pretty">
          Create a custom app first so you can test sending and verifying OTPs on WhatsApp.
        </p>
        <button
          type="button"
          onClick={onCreateApp}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98]"
        >
          <Plus className="size-4" aria-hidden="true" />
          Create First App
        </button>
      </div>
    );
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSendMsg(null);
    try {
      const data = await apiRequest<Record<string, unknown>>(
        `/api/admin/apps/${activeApp.id}/test-send-otp`,
        {
          method: 'POST',
          body: JSON.stringify({ phone: phone.trim() }),
        }
      );
      setSendMsg({
        text: typeof data.message === 'string' ? data.message : 'OTP sent on WhatsApp.',
        tone: 'ok',
      });
      setLastStatus('200 OK');
      setLastResponse(JSON.stringify(data, null, 2));
      onActivityChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send OTP.';
      const status = err instanceof ApiError ? err.status : 500;
      const body = err instanceof ApiError ? err.data : { ok: false, error: msg };
      setSendMsg({ text: msg, tone: 'err' });
      setLastStatus(`${status} ERR`);
      setLastResponse(JSON.stringify(body, null, 2));
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setVerifyMsg(null);
    try {
      const data = await apiRequest<Record<string, unknown>>(
        `/api/admin/apps/${activeApp.id}/test-verify-otp`,
        {
          method: 'POST',
          body: JSON.stringify({ phone: phone.trim(), otp: otp.trim() }),
        }
      );
      setVerifyMsg({
        text: typeof data.message === 'string' ? data.message : 'OTP verified.',
        tone: 'ok',
      });
      setLastStatus('200 OK');
      setLastResponse(JSON.stringify(data, null, 2));
      setOtp('');
      onActivityChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid OTP.';
      const status = err instanceof ApiError ? err.status : 400;
      const body = err instanceof ApiError ? err.data : { ok: false, error: msg };
      setVerifyMsg({ text: msg, tone: 'err' });
      setLastStatus(`${status} ERR`);
      setLastResponse(JSON.stringify(body, null, 2));
    } finally {
      setVerifying(false);
    }
  };

  const mins = Math.max(1, Math.round((activeApp.otpTtlSeconds || 300) / 60));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start w-full min-w-0">
      <div className="w-full min-w-0 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs sm:p-6">
        <form onSubmit={handleSend} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="test-app" className="text-[12.5px] font-semibold text-zinc-700">
              Select App Endpoint
            </label>
            <select
              id="test-app"
              value={activeApp.id}
              onChange={(e) => onSelectApp(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-[14px] text-zinc-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} (/apps/{a.slug})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="test-phone" className="text-[12.5px] font-semibold text-zinc-700">
              Recipient WhatsApp Number
            </label>
            <input
              id="test-phone"
              type="tel"
              inputMode="numeric"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="919876543210"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-[14px] text-zinc-900 tabular-nums focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
            <span className="text-[12px] text-zinc-500">
              OTP is generated and verified strictly on the backend — never displayed here.
            </span>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-55"
          >
            <Send className="size-4" aria-hidden="true" />
            {sending ? 'Sending OTP…' : 'Send Test OTP'}
          </button>

          {sendMsg && (
            <p
              role="status"
              className={cn(
                'rounded-lg border px-3 py-2 text-[13px] font-medium',
                sendMsg.tone === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              )}
            >
              {sendMsg.text}
            </p>
          )}
        </form>

        <div className="my-5 h-px bg-zinc-100" />

        <form onSubmit={handleVerify} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="test-otp" className="text-[12.5px] font-semibold text-zinc-700">
              Verify Received OTP
            </label>
            <input
              id="test-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter OTP from WhatsApp"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-[14px] text-zinc-900 tabular-nums focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-[13.5px] font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 active:scale-[0.98] disabled:opacity-55"
          >
            <ShieldCheck className="size-4 text-emerald-600" aria-hidden="true" />
            {verifying ? 'Verifying…' : 'Verify OTP'}
          </button>

          {verifyMsg && (
            <p
              role="status"
              className={cn(
                'rounded-lg border px-3 py-2 text-[13px] font-medium',
                verifyMsg.tone === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              )}
            >
              {verifyMsg.text}
            </p>
          )}
        </form>
      </div>

      <div className="flex w-full min-w-0 flex-col gap-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <h3 className="m-0 text-[15px] font-semibold text-zinc-900">Message Preview</h3>
            <p className="mt-0.5 text-[12.5px] text-zinc-500">
              Live WhatsApp bubble with sample digits.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11.5px] font-medium text-zinc-700 tabular-nums">
            {activeApp.otpLength}-digit · {mins}m
          </span>
        </div>

        <WhatsAppPreview
          template={activeApp.messageTemplate}
          appName={activeApp.name}
          otpLength={activeApp.otpLength}
          otpStyle={activeApp.otpStyle}
          boldOtp={activeApp.boldOtp}
          ttlSeconds={activeApp.otpTtlSeconds}
        />

        <div className="w-full min-w-0 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3.5 py-2 text-[12px] font-medium text-zinc-300">
            <span>Last API Response</span>
            <span className="font-mono text-[11.5px] text-zinc-400">{lastStatus}</span>
          </div>
          <pre className="m-0 max-w-full overflow-x-auto whitespace-pre-wrap break-words p-3.5 font-mono text-[12px] leading-relaxed text-zinc-100 sm:whitespace-pre sm:break-normal">
            {lastResponse}
          </pre>
        </div>
      </div>
    </div>
  );
}
