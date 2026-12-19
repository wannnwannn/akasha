import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { SelectOption } from '../../types/select';
import { useLang } from '../../contexts/LangContext';

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  className?: string;
  placement?: 'bottom' | 'top';
}

const getOptionLabel = (
  opt: SelectOption,
  t: (key: string) => string
): string => {
  if (opt.label) return opt.label;
  if (opt.labelKey) return t(opt.labelKey);
  return opt.value;
};

export const CustomSelect = ({
  value,
  onChange,
  options,
  className = '',
  placement = 'bottom',
}: CustomSelectProps) => {
  const { t } = useLang();
  const [isOpen, setIsOpen] = useState(false);
  const selectRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (selectRef.current && !selectRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption =
    options.find((o) => String(o.value) === String(value)) ??
    options.find((o) => !o.disabled) ??
    options[0];

  const displayLabel = selectedOption
    ? getOptionLabel(selectedOption, t)
    : String(value);

  return (
    <div className="relative w-full" ref={selectRef}>
      <div
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center justify-between w-full rounded-xl px-4 py-3.5 cursor-pointer font-bold text-sm transition-all select-none border border-[var(--border-color)] bg-[var(--panel-bg-alt)] ${className}`}
      >
        <span className="truncate pr-2 text-[var(--text-main)]">{displayLabel}</span>
        <ChevronRight
          size={16}
          className={`text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-90' : 'rotate-0'
          }`}
        />
      </div>

      {isOpen && (
        <div
          className={`absolute z-50 left-0 right-0 ${
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          } bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200`}
        >
          <div className="max-h-60 overflow-y-auto custom-scrollbar py-1">
            {options.map((opt) => {
              if (opt.disabled) return null;
              const isSelected = String(value) === String(opt.value);
              return (
                <div
                  key={opt.value}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`px-4 py-3 text-sm font-bold cursor-pointer transition-colors mx-1 rounded-lg ${
                    isSelected
                      ? 'text-[var(--primary)] bg-[var(--primary)]/10'
                      : 'text-[var(--text-muted)] hover:bg-[var(--border-color)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {getOptionLabel(opt, t)}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};