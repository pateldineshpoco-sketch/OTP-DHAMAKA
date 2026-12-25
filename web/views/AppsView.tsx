import { KeyRound, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { copyToClipboard } from '../lib/utils';
import type { OtpApp } from '../types';

interface AppsViewProps {
  apps: OtpApp[];
  baseUrl: string;
  loading: boolean;
  onCreate: () => void;
  onEdit: (app: OtpApp) => void;
  onTest: (app: OtpApp) => void;
  onManageKeys: (app: OtpApp) => void;
  onDelete: (app: OtpApp) => void;
  onCopied: (msg: string) => void;
}

export function AppsView({
  apps,
  baseUrl,
  loading,
  onCreate,
  onEdit,
  onTest,
  onManageKeys,
  onDelete,
  onCopied,
}: AppsViewProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="h-44 rounded-2xl border border-zinc-200 bg-zinc-100" />
        <div className="h-44 rounded-2xl border border-zinc-200 bg-zinc-100" />
      </div>
    );
  }

  if (!apps.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
        <div className="grid size-11 place-items-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
          <KeyRound className="size-5" aria-hidden="true" />
        </div>
        <h2 className="mt-3.5 text-[16px] font-semibold text-zinc-900">No apps yet</h2>
        <p className="mt-1 max-w-sm text-[13px] text-zinc-500">
          Create your first app to get a WhatsApp OTP endpoint and generate multiple API keys.
        </p>
        <button
          type="button"
          onClick={onCreate}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98]"
        >
          <Plus className="size-4" aria-hidden="true" />
          Create First App
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className="flex justify-end md:hidden">
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98]"
        >
          <Plus className="size-4" aria-hidden="true" />
          New App
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 w-full min-w-0">
        {apps.map((app) => {
          const endpoint = `/api/v1/apps/${app.slug}/send-otp`;
          const mins = Math.max(1, Math.round((app.otpTtlSeconds || 300) / 60));
          const keyCount = app.apiKeys?.length || 1;

          return (
            <article
              key={app.id}
              className="flex w-full min-w-0 flex-col gap-3.5 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs sm:p-5"
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <h3 className="m-0 truncate text-[16px] font-semibold text-zinc-900">
                    {app.name}
                  </h3>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyToClipboard(`${baseUrl}${endpoint}`);
                      if (ok) onCopied('Endpoint URL copied');
                    }}
                    className="mt-0.5 block max-w-full truncate font-mono text-[12px] text-zinc-500 transition-colors hover:text-emerald-700"
                  >
                    {endpoint}
                  </button>
                </div>
                <span className="shrink-0 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 tabular-nums">
                  {keyCount} {keyCount === 1 ? 'key' : 'keys'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-zinc-500 tabular-nums">
                <span>
                  {app.otpLength}-digit · {mins}m
                </span>
                <span>
                  Sent <strong className="font-semibold text-zinc-900">{app.stats?.sent || 0}</strong>
                </span>
                <span>
                  Verified{' '}
                  <strong className="font-semibold text-zinc-900">{app.stats?.verified || 0}</strong>
                </span>
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                <button
                  type="button"
                  onClick={() => onTest(app)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98]"
                >
                  <Send className="size-3.5" aria-hidden="true" />
                  Test
                </button>
                <button
                  type="button"
                  onClick={() => onManageKeys(app)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-800 transition-colors hover:bg-zinc-50 active:scale-[0.98]"
                >
                  <KeyRound className="size-3.5 text-emerald-600" aria-hidden="true" />
                  Keys ({keyCount})
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(app)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 active:scale-[0.98]"
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(app)}
                  aria-label={`Delete ${app.name}`}
                  className="ml-auto grid size-8 place-items-center rounded-lg border border-red-200 bg-white text-red-600 transition-colors hover:bg-red-50 active:scale-95"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
