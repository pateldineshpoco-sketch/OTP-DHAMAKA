import { Fragment, type ReactNode } from 'react';
import { CheckCheck } from 'lucide-react';
import { mergeTemplate } from '../lib/utils';
import type { OtpStyle } from '../types';

interface WhatsAppPreviewProps {
  template: string;
  appName: string;
  otpLength: number;
  otpStyle: OtpStyle;
  boldOtp: boolean;
  ttlSeconds: number;
}

function renderFormattedLine(line: string, lineKey: number): ReactNode {
  // Parse *bold*, _italic_, ~strike~ safely into React nodes (no HTML injection)
  const regex = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/g;
  const parts = line.split(regex);
  return parts.map((part, i) => {
    const key = `${lineKey}-${i}`;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={key} className="font-bold text-zinc-950">
          {part.slice(1, -1)}
        </strong>
      );
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('~') && part.endsWith('~') && part.length > 2) {
      return (
        <del key={key} className="line-through">
          {part.slice(1, -1)}
        </del>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function WhatsAppPreview(props: WhatsAppPreviewProps) {
  const merged = mergeTemplate(props);
  const lines = merged.split('\n');

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-xl border border-zinc-200 bg-[#ebe6de] p-3.5 sm:p-5">
      <div className="min-w-0 max-w-[94%] rounded-xl rounded-tl-xs bg-white px-3.5 py-2.5 shadow-sm">
        <div className="text-[14px] leading-[1.45] text-[#111b21] break-words">
          {lines.map((line, idx) =>
            line === '' ? (
              <div key={idx} className="h-2.5" aria-hidden="true" />
            ) : (
              <p key={idx} className="m-0">
                {renderFormattedLine(line, idx)}
              </p>
            )
          )}
        </div>
        <div className="mt-1.5 flex items-center justify-end gap-1 text-[10.5px] text-zinc-500 tabular-nums">
          <span>10:42 PM</span>
          <CheckCheck className="size-3.5 text-sky-600" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
