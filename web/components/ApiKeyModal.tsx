import { Copy, KeyRound } from 'lucide-react';
import { Modal } from './Modal';
import { buildCurlSnippets, copyToClipboard } from '../lib/utils';

interface ApiKeyModalProps {
  open: boolean;
  title: string;
  appName: string;
  slug: string;
  apiKey: string | null;
  baseUrl: string;
  onClose: () => void;
  onCopied: (label: string) => void;
}

export function ApiKeyModal({
  open,
  title,
  appName,
  slug,
  apiKey,
  baseUrl,
  onClose,
  onCopied,
}: ApiKeyModalProps) {
  const { sendCurl, verifyCurl } = buildCurlSnippets(baseUrl, slug, apiKey || '<YOUR_API_KEY>');

  const handleCopy = async (value: string, label: string) => {
    const ok = await copyToClipboard(value);
    if (ok) onCopied(label);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={title}
      description={
        apiKey
          ? 'Save this key now. For security, only a SHA-256 hash is stored on the server.'
          : 'Replace <YOUR_API_KEY> with your secret key or rotate the key to issue a new one.'
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-800">
            <KeyRound className="size-3.5" aria-hidden="true" />
            <span>Secret API Key ({appName})</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-[12.5px] text-zinc-900">
              {apiKey || 'Stored hashed — rotate key to generate a new one'}
            </code>
            {apiKey && (
              <button
                type="button"
                onClick={() => handleCopy(apiKey, 'Secret API key copied')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-95"
              >
                <Copy className="size-3.5" />
                Copy
              </button>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3.5 py-2 text-[12px] font-medium text-zinc-300">
            <span>Send OTP (cURL)</span>
            <button
              type="button"
              onClick={() => handleCopy(sendCurl, 'Send cURL copied')}
              className="rounded-md px-2 py-0.5 text-[11.5px] font-medium text-zinc-200 transition-colors hover:bg-zinc-800 active:scale-95"
            >
              Copy
            </button>
          </div>
          <pre className="m-0 overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-zinc-100">
            {sendCurl}
          </pre>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3.5 py-2 text-[12px] font-medium text-zinc-300">
            <span>Verify OTP (cURL)</span>
            <button
              type="button"
              onClick={() => handleCopy(verifyCurl, 'Verify cURL copied')}
              className="rounded-md px-2 py-0.5 text-[11.5px] font-medium text-zinc-200 transition-colors hover:bg-zinc-800 active:scale-95"
            >
              Copy
            </button>
          </div>
          <pre className="m-0 overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-zinc-100">
            {verifyCurl}
          </pre>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-2 text-[13.5px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 active:scale-[0.98]"
        >
          Done
        </button>
      </div>
    </Modal>
  );
}
