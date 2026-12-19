import React from 'react';

const TONE_CLASSES = {
  pine: 'bg-pine-tint border-[#a7f3d0] text-pine',
  crimson: 'bg-crimson-tint border-[#fecdd3] text-crimson',
  ochre: 'bg-ochre-tint border-[#fed7aa] text-ochre',
  neutral: 'bg-linen border-hairline text-ink',
};

/**
 * Shared high-contrast semantic callout banner (WCAG AA/AAA >= 6.5:1).
 */
export default function StatusBanner({
  tone = 'neutral',
  role,
  icon: Icon,
  title,
  children,
  className = '',
}) {
  const toneCls = TONE_CLASSES[tone] || TONE_CLASSES.neutral;
  return (
    <div
      role={role}
      className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${toneCls} ${className}`}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />}
      <div className="min-w-0 space-y-0.5">
        {title && <div className="font-semibold text-pretty">{title}</div>}
        {children && <div className="text-ink text-pretty leading-relaxed">{children}</div>}
      </div>
    </div>
  );
}
