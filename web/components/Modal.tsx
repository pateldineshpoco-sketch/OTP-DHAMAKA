import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../lib/utils';

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  dismissable?: boolean;
  children: ReactNode;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-3xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  dismissable = true,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open || !dismissable || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dismissable, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-zinc-950/40"
        onClick={dismissable ? onClose : undefined}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative z-10 flex w-full flex-col rounded-2xl border border-zinc-200 bg-white shadow-lg max-h-[88dvh]',
          SIZE_CLASSES[size]
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="m-0 text-[16px] font-semibold text-zinc-900">{title}</h2>
            {description && (
              <p className="mt-0.5 text-[13px] text-zinc-500">{description}</p>
            )}
          </div>
          {dismissable && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="grid size-8 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 active:scale-95"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>
      </div>
    </div>
  );
}
