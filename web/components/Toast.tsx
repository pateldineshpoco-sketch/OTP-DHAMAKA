import { Check } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 z-[60] -translate-x-1/2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6"
    >
      <div className="flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-[13px] font-medium text-white shadow-md">
        <Check className="size-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
        <span className="truncate">{message}</span>
      </div>
    </div>
  );
}
