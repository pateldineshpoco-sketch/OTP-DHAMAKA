import { useEffect, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  Copy,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { cn, copyToClipboard, formatRelativeTime } from '../lib/utils';
import type { GatewaySettings, SenderInfo, SenderPoolSnapshot } from '../types';

interface SenderAuthViewProps {
  pool: SenderPoolSnapshot;
  settings: GatewaySettings;
  onAddSender: (label: string, phone: string) => Promise<void>;
  onRepairSender: (senderId: string, phone: string) => Promise<void>;
  onTogglePause: (sender: SenderInfo) => Promise<void>;
  onRequestDeleteSender: (sender: SenderInfo) => void;
  onSaveSettings: (patch: Partial<GatewaySettings>) => Promise<void>;
  onCopied: (msg: string) => void;
}

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  cooldown: { label: 'Cooldown', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  paused: { label: 'Paused', cls: 'border-zinc-200 bg-zinc-100 text-zinc-600' },
  awaiting_code: { label: 'Enter Code', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  connecting: { label: 'Connecting', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  disconnected: { label: 'Offline', cls: 'border-zinc-200 bg-zinc-50 text-zinc-600' },
  banned: { label: 'Banned', cls: 'border-red-200 bg-red-50 text-red-700' },
};

export function SenderAuthView({
  pool,
  settings,
  onAddSender,
  onRepairSender,
  onTogglePause,
  onRequestDeleteSender,
  onSaveSettings,
  onCopied,
}: SenderAuthViewProps) {
  const [label, setLabel] = useState('');
  const [phone, setPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  const [repairingId, setRepairingId] = useState<string | null>(null);
  const [repairPhone, setRepairPhone] = useState('');
  const [repairBusy, setRepairBusy] = useState(false);

  // Keep advanced anti-ban settings collapsed by default so UI stays super simple!
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [spintaxEnabled, setSpintaxEnabled] = useState(settings.spintaxEnabled);
  const [minDelayMs, setMinDelayMs] = useState(String(settings.minDelayMs));
  const [maxDelayMs, setMaxDelayMs] = useState(String(settings.maxDelayMs));
  const [maxPerHour, setMaxPerHour] = useState(String(settings.maxPerHour));
  const [dailyCap, setDailyCap] = useState(String(settings.dailyCap));
  const [recipientCooldownSeconds, setRecipientCooldownSeconds] = useState(
    String(settings.recipientCooldownSeconds)
  );
  const [ipAllowlistEnabled, setIpAllowlistEnabled] = useState(settings.ipAllowlistEnabled);
  const [ipAllowlistText, setIpAllowlistText] = useState(settings.ipAllowlist.join('\n'));
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSpintaxEnabled(settings.spintaxEnabled);
    setMinDelayMs(String(settings.minDelayMs));
    setMaxDelayMs(String(settings.maxDelayMs));
    setMaxPerHour(String(settings.maxPerHour));
    setDailyCap(String(settings.dailyCap));
    setRecipientCooldownSeconds(String(settings.recipientCooldownSeconds));
    setIpAllowlistEnabled(settings.ipAllowlistEnabled);
    setIpAllowlistText(settings.ipAllowlist.join('\n'));
  }, [settings]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAdding(true);
    try {
      await onAddSender(label.trim(), phone.trim());
      setLabel('');
      setPhone('');
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to generate pairing code.');
    } finally {
      setAdding(false);
    }
  };

  const handleRepairSubmit = async (e: FormEvent, senderId: string) => {
    e.preventDefault();
    setRepairBusy(true);
    try {
      await onRepairSender(senderId, repairPhone.trim());
      setRepairingId(null);
      setRepairPhone('');
    } finally {
      setRepairBusy(false);
    }
  };

  const handleSettingsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({
        spintaxEnabled,
        minDelayMs: Number(minDelayMs),
        maxDelayMs: Number(maxDelayMs),
        maxPerHour: Number(maxPerHour),
        dailyCap: Number(dailyCap),
        recipientCooldownSeconds: Number(recipientCooldownSeconds),
        ipAllowlistEnabled,
        ipAllowlist: ipAllowlistText
          .split(/[\n,]/)
          .map((x) => x.trim())
          .filter(Boolean),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      {/* Add WhatsApp Number */}
      {pool.provider === 'baileys' && (
        <section className="w-full min-w-0 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs sm:p-5">
          <h2 className="m-0 text-[15px] font-semibold text-zinc-900">
            Connect a WhatsApp Number
          </h2>
          <p className="mt-0.5 text-[13px] text-zinc-500">
            Get an 8-digit code — add 1 or more numbers for automatic rotation.
          </p>

          <form onSubmit={handleAdd} className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="text"
              maxLength={40}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Name (optional, e.g. SIM 1)"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-[14px] text-zinc-900 focus:border-emerald-600"
            />
            <input
              type="tel"
              inputMode="numeric"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (e.g. 919876543210)"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-[14px] text-zinc-900 tabular-nums focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-55"
            >
              <Plus className="size-4" />
              {adding ? 'Getting Code…' : 'Get Code'}
            </button>
          </form>

          {addError && (
            <p className="mt-3 m-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">
              {addError}
            </p>
          )}
        </section>
      )}

      {/* Connected Numbers */}
      <section className="flex w-full min-w-0 flex-col gap-3">
        {pool.senders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-10 text-center">
            <div className="grid size-10 place-items-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-500">
              <Smartphone className="size-5" />
            </div>
            <h3 className="mt-3 text-[14.5px] font-semibold text-zinc-900">No numbers connected</h3>
            <p className="mt-1 max-w-xs text-[13px] text-zinc-500">
              Enter your WhatsApp number above to link it with an 8-digit pairing code.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 w-full min-w-0">
            {pool.senders.map((sender) => {
              const st = STATUS_STYLE[sender.status] || STATUS_STYLE.disconnected;
              return (
                <article
                  key={sender.id}
                  className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <h3 className="m-0 truncate text-[15px] font-semibold text-zinc-900">
                        {sender.label}
                      </h3>
                      <p className="mt-0.5 truncate font-mono text-[12px] text-zinc-500 tabular-nums">
                        {sender.phone || 'Not linked'} · {formatRelativeTime(sender.lastUsedAt)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        st.cls
                      )}
                    >
                      {st.label}
                    </span>
                  </div>

                  {sender.pairingCode && sender.status === 'awaiting_code' && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-medium text-amber-900">
                          WhatsApp → Linked Devices
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(sender.pairingCode || '');
                            if (ok) onCopied('Pairing code copied');
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 active:scale-95"
                        >
                          <Copy className="size-3" />
                          Copy
                        </button>
                      </div>
                      <div className="mt-2 rounded-lg border border-amber-200 bg-white py-2 text-center font-mono text-[22px] font-bold text-zinc-900 tabular-nums">
                        {sender.pairingCode}
                      </div>
                    </div>
                  )}

                  {sender.lastError && (
                    <p className="m-0 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-[12px] text-zinc-600">
                      {sender.lastError}
                    </p>
                  )}

                  <div className="flex items-center gap-4 text-[12px] text-zinc-500 tabular-nums">
                    <span>
                      Today: <strong className="text-zinc-900">{sender.dayCount}/{sender.dailyCap}</strong>
                    </span>
                    <span>
                      Hour: <strong className="text-zinc-900">{sender.hourCount}/{sender.maxPerHour}</strong>
                    </span>
                  </div>

                  {repairingId === sender.id && (
                    <form
                      onSubmit={(e) => handleRepairSubmit(e, sender.id)}
                      className="flex gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-2"
                    >
                      <input
                        type="tel"
                        inputMode="numeric"
                        required
                        value={repairPhone}
                        onChange={(e) => setRepairPhone(e.target.value)}
                        placeholder="919876543210"
                        className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-[13px] tabular-nums"
                      />
                      <button
                        type="submit"
                        disabled={repairBusy}
                        className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {repairBusy ? '…' : 'Code'}
                      </button>
                    </form>
                  )}

                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                    {sender.status !== 'banned' && (
                      <button
                        type="button"
                        onClick={() => onTogglePause(sender)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-700 hover:bg-zinc-50 active:scale-[0.98]"
                      >
                        {sender.paused ? (
                          <>
                            <Play className="size-3.5 text-emerald-600" />
                            Resume
                          </>
                        ) : (
                          <>
                            <Pause className="size-3.5" />
                            Pause
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setRepairingId(repairingId === sender.id ? null : sender.id);
                        setRepairPhone((sender.phone || '').replace(/\D/g, ''));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-700 hover:bg-zinc-50 active:scale-[0.98]"
                    >
                      <RefreshCw className="size-3.5" />
                      Re-pair
                    </button>

                    <button
                      type="button"
                      onClick={() => onRequestDeleteSender(sender)}
                      aria-label={`Remove ${sender.label}`}
                      className="ml-auto grid size-8 place-items-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 active:scale-95"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Collapsible Advanced Safety Settings (keeps UI clean & simple!) */}
      <section className="w-full min-w-0 rounded-2xl border border-zinc-200/80 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
        >
          <div className="flex items-center gap-2.5">
            <Shield className="size-4 text-emerald-600" />
            <div>
              <div className="text-[14px] font-semibold text-zinc-900">
                Anti-Ban &amp; Safety Settings
              </div>
              <div className="text-[12px] text-zinc-500">
                Delay queue, daily caps, spin-tax &amp; optional IP allowlist
              </div>
            </div>
          </div>
          <ChevronDown
            className={cn(
              'size-4 text-zinc-500 transition-transform duration-150',
              showAdvanced && 'rotate-180'
            )}
          />
        </button>

        {showAdvanced && (
          <form
            onSubmit={handleSettingsSubmit}
            className="flex flex-col gap-4 border-t border-zinc-100 px-4 py-4 sm:px-5"
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-zinc-700">
                Min Delay (ms)
                <input
                  type="number"
                  min={0}
                  max={30000}
                  value={minDelayMs}
                  onChange={(e) => setMinDelayMs(e.target.value)}
                  className="rounded-lg border border-zinc-300 px-2.5 py-2 text-[13.5px] font-normal tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-zinc-700">
                Max Delay (ms)
                <input
                  type="number"
                  min={0}
                  max={60000}
                  value={maxDelayMs}
                  onChange={(e) => setMaxDelayMs(e.target.value)}
                  className="rounded-lg border border-zinc-300 px-2.5 py-2 text-[13.5px] font-normal tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-zinc-700">
                Hourly Cap
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={maxPerHour}
                  onChange={(e) => setMaxPerHour(e.target.value)}
                  className="rounded-lg border border-zinc-300 px-2.5 py-2 text-[13.5px] font-normal tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-zinc-700">
                Daily Cap
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={dailyCap}
                  onChange={(e) => setDailyCap(e.target.value)}
                  className="rounded-lg border border-zinc-300 px-2.5 py-2 text-[13.5px] font-normal tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-zinc-700">
                Cooldown (sec)
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={recipientCooldownSeconds}
                  onChange={(e) => setRecipientCooldownSeconds(e.target.value)}
                  className="rounded-lg border border-zinc-300 px-2.5 py-2 text-[13.5px] font-normal tabular-nums"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-zinc-800">
                <input
                  type="checkbox"
                  checked={spintaxEnabled}
                  onChange={(e) => setSpintaxEnabled(e.target.checked)}
                  className="size-4 rounded accent-emerald-600"
                />
                <span>Vary greeting/footer text slightly to avoid spam flags</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-zinc-800">
                <input
                  type="checkbox"
                  checked={ipAllowlistEnabled}
                  onChange={(e) => setIpAllowlistEnabled(e.target.checked)}
                  className="size-4 rounded accent-emerald-600"
                />
                <span>Only allow API requests from listed IPs</span>
              </label>

              {ipAllowlistEnabled && (
                <textarea
                  rows={3}
                  value={ipAllowlistText}
                  onChange={(e) => setIpAllowlistText(e.target.value)}
                  placeholder={'203.0.113.10\n198.51.100.0/24'}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-[12.5px] text-zinc-900"
                />
              )}
            </div>

            <div>
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-55"
              >
                {savingSettings ? 'Saving…' : 'Save Settings'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
