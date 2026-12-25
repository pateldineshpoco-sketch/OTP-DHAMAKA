import { Activity } from 'lucide-react';
import { EVENT_META, cn, formatClockTime } from '../lib/utils';
import type { ActivityLog } from '../types';

interface ActivityListProps {
  logs: ActivityLog[];
  loading?: boolean;
}

const TONE_CLASSES: Record<'ok' | 'warn' | 'err' | 'neutral', string> = {
  ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warn: 'bg-amber-50 text-amber-800 border-amber-200',
  err: 'bg-red-50 text-red-700 border-red-200',
  neutral: 'bg-zinc-100 text-zinc-700 border-zinc-200',
};

export function ActivityList({ logs, loading = false }: ActivityListProps) {
  if (loading) {
    return (
      <div className="flex flex-col gap-2.5 p-5">
        <div className="h-11 rounded-lg bg-zinc-100" />
        <div className="h-11 rounded-lg bg-zinc-100" />
        <div className="h-11 rounded-lg bg-zinc-100" />
      </div>
    );
  }

  if (!logs.length) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
        <div className="grid size-10 place-items-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-400">
          <Activity className="size-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 text-[14px] font-semibold text-zinc-900">No activity yet</h3>
        <p className="mt-1 max-w-xs text-[13px] text-zinc-500 text-pretty">
          Create a custom app and send a test OTP to see masked delivery events here.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile & small screens: crisp stacked rows — ZERO horizontal scrollbar */}
      <div className="divide-y divide-zinc-100 md:hidden">
        {logs.map((log) => {
          const meta = EVENT_META[log.event] || { label: log.event, tone: 'neutral' as const };
          return (
            <div key={log.id} className="flex flex-col gap-1.5 px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[13.5px] font-semibold text-zinc-900">
                  {log.appName}
                </span>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
                    TONE_CLASSES[meta.tone]
                  )}
                >
                  {meta.label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[12px] text-zinc-500">
                <span className="truncate">
                  {log.phone ? (
                    <span className="font-mono tabular-nums text-zinc-700">{log.phone}</span>
                  ) : null}
                  {log.phone && log.detail ? ' · ' : ''}
                  {log.detail || ''}
                </span>
                <span className="shrink-0 tabular-nums text-zinc-400">
                  {formatClockTime(log.ts)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop: clean spacious table with zero horizontal overflow */}
      <div className="hidden md:block">
        <table className="w-full table-fixed border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[11.5px] font-semibold text-zinc-500">
              <th className="w-[20%] py-2.5 pl-5 pr-3">App</th>
              <th className="w-[16%] px-3 py-2.5">Event</th>
              <th className="w-[20%] px-3 py-2.5">Recipient</th>
              <th className="w-[32%] px-3 py-2.5">Detail</th>
              <th className="w-[12%] py-2.5 pl-3 pr-5 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {logs.map((log) => {
              const meta = EVENT_META[log.event] || { label: log.event, tone: 'neutral' as const };
              return (
                <tr key={log.id} className="transition-colors hover:bg-zinc-50/60">
                  <td className="truncate py-3 pl-5 pr-3 font-medium text-zinc-900">
                    {log.appName}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap',
                        TONE_CLASSES[meta.tone]
                      )}
                    >
                      {meta.label}
                    </span>
                  </td>
                  <td className="truncate px-3 py-3 font-mono text-[12.5px] text-zinc-700 tabular-nums">
                    {log.phone || '—'}
                  </td>
                  <td className="truncate px-3 py-3 text-zinc-500">{log.detail || '—'}</td>
                  <td className="py-3 pl-3 pr-5 text-right text-zinc-400 tabular-nums whitespace-nowrap">
                    {formatClockTime(log.ts)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
