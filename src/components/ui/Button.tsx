import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-contrast)] border border-[var(--primary-border)] shadow-[0_4px_16px_var(--shadow-color)]',
  secondary:
    'bg-[var(--surface-2)] hover:bg-[var(--surface-hover)] text-[var(--text-main)] border border-[var(--border-color)]',
  danger:
    'bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--danger)] border border-[var(--border-color)]',
  ghost:
    'bg-transparent hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent',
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
    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm tracking-tight transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none ${VARIANTS[variant]} ${className}`}
    {...props}
  >
    {children}
  </button>
);