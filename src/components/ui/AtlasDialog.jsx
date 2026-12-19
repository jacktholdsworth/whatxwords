import React, { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Shared Field-Atlas dialog shell.
 * Adapts structurally: thumb-friendly bottom sheet on mobile (< 640px), centered modal on desktop.
 */
export default function AtlasDialog({
  title,
  subtitle,
  icon: Icon,
  iconClassName = 'text-ink',
  titleId,
  maxWidth = 'max-w-2xl',
  onClose,
  children,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`animate-atlas-enter w-full ${maxWidth} max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-paper shadow-atlas border-t sm:border border-hairline px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 space-y-5`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet drag handle indicator */}
        <div className="sm:hidden flex justify-center pb-1" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-hairline" />
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2
              id={titleId}
              className="font-display text-lg font-bold text-ink flex items-center gap-2 text-balance"
            >
              {Icon && <Icon className={`w-5 h-5 shrink-0 ${iconClassName}`} aria-hidden="true" />}
              <span>{title}</span>
            </h2>
            {subtitle && <p className="text-xs text-ink-muted text-pretty leading-relaxed">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-1.5 -mt-1.5 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-linen transition-colors shrink-0"
            aria-label={`Close ${typeof title === 'string' ? title : 'dialog'}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
