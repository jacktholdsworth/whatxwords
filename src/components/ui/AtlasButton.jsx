import React from 'react';

const VARIANT_CLASSES = {
  primary: 'bg-ink text-paper border-ink hover:opacity-90',
  pine: 'bg-pine text-paper border-pine hover:opacity-95',
  'pine-soft': 'bg-pine-tint text-pine border-[#a7f3d0] hover:bg-[#d1fae5]',
  secondary: 'bg-paper text-ink border-hairline hover:bg-linen',
  linen: 'bg-linen text-ink border-hairline hover:bg-[#e7e2d8]',
  icon: 'bg-paper text-ink border-hairline hover:bg-linen min-w-[44px] min-h-[44px] px-0',
  'icon-linen': 'bg-linen text-ink border-hairline hover:bg-[#e7e2d8] min-w-[44px] min-h-[44px] px-0',
};

/**
 * Shared Field-Atlas button primitive with >=44px mobile touch targets,
 * whitespace-nowrap protection, and tactile active press.
 */
export default function AtlasButton({
  variant = 'secondary',
  active = false,
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-all active:scale-[0.98] disabled:opacity-50';
  const variantCls = active
    ? 'bg-ink text-paper border-ink'
    : VARIANT_CLASSES[variant] || VARIANT_CLASSES.secondary;

  return (
    <button type={type} className={`${base} ${variantCls} ${className}`} {...props}>
      {children}
    </button>
  );
}
