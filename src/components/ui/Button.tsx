import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white shadow-lg shadow-[var(--shadow-color)]',
  secondary:
    'bg-[var(--bg-base)] hover:bg-[var(--border-color)] text-[var(--text-main)] border border-[var(--border-color)]',
  danger:
    'bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30',
  ghost:
    'hover:bg-[var(--panel-bg)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
};

export const Button = ({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) => (
  <button
    type={type}
    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    {...props}
  >
    {children}
  </button>
);