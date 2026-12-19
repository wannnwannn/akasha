import type { InputHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: LucideIcon;
}

export const Input = ({ icon: Icon, className = '', ...props }: InputProps) => (
  <div className="relative flex items-center w-full">
    {Icon && (
      <Icon
        className="absolute left-4 text-[var(--text-muted)] pointer-events-none"
        size={20}
      />
    )}
    <input
      className={`w-full bg-[var(--panel-bg-alt)] border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all placeholder:text-[var(--text-muted)] font-medium ${
        Icon ? 'pl-12' : ''
      } ${className}`}
      {...props}
    />
  </div>
);