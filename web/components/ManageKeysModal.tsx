import { useEffect, useState, type FormEvent } from 'react';
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { buildCurlSnippets, copyToClipboard, formatRelativeTime } from '../lib/utils';
import type { OtpApp } from '../types';

interface ManageKeysModalProps {
  open: boolean;
  app: OtpApp | null;
  baseUrl: string;
  onClose: () => void;
  onCreateKey: (appId: string, name: string) => Promise<{ apiKey: string; keyName: string }>;
  onRevokeKey: (appId: string, keyId: string, keyName: string) => Promise<void>;
  onCopied: (msg: string) => void;
}

export function ManageKeysModal({
  open,
  app,
  baseUrl,
  onClose,
  onCreateKey,
  onRevokeKey,
  onCopied,
}: ManageKeysModalProps) {
  const [newKeyName, setNewKeyName] = useState('');
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [freshKey, setFreshKey] = useState<{ name: string; value: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setNewKeyName('');
      setFreshKey(null);
      setError('');
    }
  }, [open, app?.id]);

  if (!app) return null;

  const keys = app.apiKeys || [];
  const { sendCurl } = buildCurlSnippets(baseUrl, app.slug, freshKey?.value || '<YOUR_API_KEY>');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const res = await onCreateKey(app.id, newKeyName.trim() || `Key ${keys.length + 1}`);
      setFreshKey({ name: res.keyName, value: res.apiKey });
      setNewKeyName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create key.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (keyId: string, name: string) => {
    setError('');
    setRevokingId(keyId);
    try {
      await onRevokeKey(app.id, keyId, name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke key.');
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={`API Keys — ${app.name}`}
      description={`Create separate keys for different projects using /api/v1/apps/${app.slug}.`}
    >
      <div className="flex flex-col gap-4">
        {/* Create new named key */}
        <form onSubmit={handleCreate} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={40}
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Key label (e.g. Website, Android App)"
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[14px] text-zinc-900 focus:border-emerald-600"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-[13.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
          >
            <Plus className="size-4" />
            {creating ? 'Adding…' : 'New Key'}
          </button>
        </form>

        {error && (
          <p className="m-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">
            {error}
          </p>
        )}

        {/* Newly created key (shown once) */}
        {freshKey && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-800">
              <KeyRound className="size-3.5" />
              <span>Copy "{freshKey.name}" now — it won't be shown again</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-[12px] text-zinc-900">
                {freshKey.value}
              </code>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(freshKey.value);
                  if (ok) onCopied('API key copied');
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-[12px] font-semibold text-white hover:bg-emerald-700 active:scale-95"
              >
                <Copy className="size-3.5" />
                Copy
              </button>
            </div>
          </div>
        )}

        {/* Existing keys list */}
        <div className="overflow-hidden rounded-xl border border-zinc-200 divide-y divide-zinc-100">
          {keys.length === 0 ? (
            <p className="m-0 px-4 py-6 text-center text-[13px] text-zinc-500">
              No active API keys. Create one above to use this endpoint.
            </p>
          ) : (
            keys.map((k) => (
              <div key={k.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="m-0 truncate text-[13.5px] font-semibold text-zinc-900">{k.name}</p>
                  <p className="m-0 mt-0.5 truncate font-mono text-[11.5px] text-zinc-500 tabular-nums">
                    {k.keyPrefix} · Used: {formatRelativeTime(k.lastUsedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={revokingId === k.id}
                  onClick={() => handleRevoke(k.id, k.name)}
                  aria-label={`Revoke ${k.name}`}
                  className="grid size-8 shrink-0 place-items-center rounded-lg border border-red-200 bg-white text-red-600 transition-colors hover:bg-red-50 active:scale-95 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Quick cURL preview */}
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3.5 py-2 text-[12px] text-zinc-300">
            <span>Quick cURL</span>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyToClipboard(sendCurl);
                if (ok) onCopied('cURL copied');
              }}
              className="rounded px-2 py-0.5 text-[11.5px] font-medium text-zinc-200 hover:bg-zinc-800 active:scale-95"
            >
              Copy
            </button>
          </div>
          <pre className="m-0 overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed text-zinc-100 whitespace-pre-wrap break-all sm:whitespace-pre sm:break-normal">
            {sendCurl}
          </pre>
        </div>
      </div>
    </Modal>
  );
}
