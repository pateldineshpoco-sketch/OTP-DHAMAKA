import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { WhatsAppPreview } from './WhatsAppPreview';
import { TEMPLATE_PRESETS, slugify } from '../lib/utils';
import type { AppPayload, OtpApp, OtpStyle } from '../types';

interface AppEditorModalProps {
  open: boolean;
  editingApp: OtpApp | null;
  defaultTemplate: string;
  onClose: () => void;
  onSubmit: (payload: AppPayload, editingId: string | null) => Promise<void>;
}

const VARIABLES = ['{{appName}}', '{{otp}}', '{{expiry}}'];

export function AppEditorModal({
  open,
  editingApp,
  defaultTemplate,
  onClose,
  onSubmit,
}: AppEditorModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [otpLength, setOtpLength] = useState<4 | 6>(6);
  const [otpTtlSeconds, setOtpTtlSeconds] = useState(300);
  const [otpStyle, setOtpStyle] = useState<OtpStyle>('spaced_grouped');
  const [boldOtp, setBoldOtp] = useState(true);
  const [messageTemplate, setMessageTemplate] = useState(defaultTemplate || TEMPLATE_PRESETS.clean);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    if (editingApp) {
      setName(editingApp.name);
      setSlug(editingApp.slug);
      setSlugTouched(true);
      setOtpLength(editingApp.otpLength);
      setOtpTtlSeconds(editingApp.otpTtlSeconds);
      setOtpStyle(editingApp.otpStyle);
      setBoldOtp(editingApp.boldOtp);
      setMessageTemplate(editingApp.messageTemplate || defaultTemplate);
    } else {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setOtpLength(6);
      setOtpTtlSeconds(300);
      setOtpStyle('spaced_grouped');
      setBoldOtp(true);
      setMessageTemplate(defaultTemplate || TEMPLATE_PRESETS.clean);
    }
  }, [open, editingApp, defaultTemplate]);

  const handleInsertVariable = (token: string) => {
    const el = textareaRef.current;
    if (!el) {
      setMessageTemplate((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? messageTemplate.length;
    const end = el.selectionEnd ?? messageTemplate.length;
    const next = messageTemplate.slice(0, start) + token + messageTemplate.slice(end);
    setMessageTemplate(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          slug: slugify(slug),
          otpLength,
          otpTtlSeconds,
          otpStyle,
          boldOtp,
          messageTemplate: messageTemplate.trim(),
        },
        editingApp?.id ?? null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save app.');
    } finally {
      setSaving(false);
    }
  };

  const displaySlug = slugify(slug) || 'your-app';

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editingApp ? `Edit ${editingApp.name}` : 'Create Custom App'}
      description="Customize endpoint path, OTP formatting, and WhatsApp message design."
      dismissable={!saving}
    >
      <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 min-w-0">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="editor-app-name" className="text-[12.5px] font-semibold text-zinc-700">
                App Name
              </label>
              <input
                id="editor-app-name"
                type="text"
                maxLength={40}
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slugTouched && !editingApp) setSlug(slugify(val));
                }}
                placeholder="e.g. MyStore"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[14px] text-zinc-900 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="editor-app-slug" className="text-[12.5px] font-semibold text-zinc-700">
                Endpoint Slug
              </label>
              <input
                id="editor-app-slug"
                type="text"
                maxLength={32}
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="mystore"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-[13.5px] text-zinc-900 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
              />
            </div>
          </div>

          <p className="-mt-2 text-[12px] text-zinc-500 break-all">
            Endpoint:{' '}
            <span className="font-mono text-zinc-800">/api/v1/apps/{displaySlug}/send-otp</span>
          </p>

          <div className="grid gap-3 grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="editor-length" className="text-[12px] font-semibold text-zinc-700">
                Length
              </label>
              <select
                id="editor-length"
                value={otpLength}
                onChange={(e) => setOtpLength(Number(e.target.value) === 4 ? 4 : 6)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-[13.5px] text-zinc-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
              >
                <option value={6}>6 digits</option>
                <option value={4}>4 digits</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="editor-ttl" className="text-[12px] font-semibold text-zinc-700">
                Expiry
              </label>
              <select
                id="editor-ttl"
                value={otpTtlSeconds}
                onChange={(e) => setOtpTtlSeconds(Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-[13.5px] text-zinc-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
              >
                <option value={60}>1 min</option>
                <option value={180}>3 min</option>
                <option value={300}>5 min</option>
                <option value={600}>10 min</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="editor-style" className="text-[12px] font-semibold text-zinc-700">
                Spacing
              </label>
              <select
                id="editor-style"
                value={otpStyle}
                onChange={(e) => setOtpStyle(e.target.value as OtpStyle)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-[13.5px] text-zinc-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
              >
                <option value="spaced_grouped">4 8 2  9 1 5</option>
                <option value="spaced">4 8 2 9 1 5</option>
                <option value="compact">482915</option>
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-zinc-700">
            <input
              type="checkbox"
              checked={boldOtp}
              onChange={(e) => setBoldOtp(e.target.checked)}
              className="size-4 rounded accent-emerald-600"
            />
            <span>
              Display OTP in <strong className="font-semibold text-zinc-900">bold</strong>
            </span>
          </label>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="editor-template" className="text-[12.5px] font-semibold text-zinc-700">
                Message Design
              </label>
              <div className="flex items-center gap-1.5">
                {(['clean', 'minimal', 'strict'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMessageTemplate(TEMPLATE_PRESETS[preset])}
                    className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11.5px] font-medium capitalize text-zinc-600 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
                  >
                    {preset === 'strict' ? 'Security' : preset}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              ref={textareaRef}
              id="editor-template"
              rows={6}
              maxLength={800}
              required
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="w-full resize-y rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-[13.5px] leading-relaxed text-zinc-900 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] text-zinc-500">Insert:</span>
              {VARIABLES.map((token) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => handleInsertVariable(token)}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11.5px] text-zinc-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
                >
                  {token}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 min-w-0">
          <span className="text-[12.5px] font-semibold text-zinc-700">Live WhatsApp Preview</span>
          <WhatsAppPreview
            template={messageTemplate}
            appName={name.trim() || 'MyApp'}
            otpLength={otpLength}
            otpStyle={otpStyle}
            boldOtp={boldOtp}
            ttlSeconds={otpTtlSeconds}
          />
          <p className="text-[12px] text-zinc-500">
            Supports <span className="font-mono text-zinc-700">*bold*</span>,{' '}
            <span className="font-mono text-zinc-700">_italic_</span>, and{' '}
            <span className="font-mono text-zinc-700">~strike~</span>.
          </p>

          <div className="mt-auto flex flex-col-reverse gap-2 border-t border-zinc-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-[13.5px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? 'Saving…' : editingApp ? 'Save Changes' : 'Create App & Key'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
