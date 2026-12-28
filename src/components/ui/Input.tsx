import type { InputHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: LucideIcon;
}

export const Input = ({ icon: Icon, className = '', ...props }: InputProps) => (
  <div className="relative flex items-center w-full">
    {Icon && (
      <Icon
        className="absolute left-3.5 text-[var(--text-muted)] pointer-events-none"
        size={18}
      />
    )}
    <input
      className={`w-full h-11 min-h-[44px] bg-[var(--surface-2)] border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-3.5 py-2.5 text-sm font-semibold tracking-tight placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)] focus:bg-[var(--surface-1)] transition-all duration-200 ${
        Icon ? 'pl-10' : ''
      } ${className}`}
      {...props}
    />
  </div>
);