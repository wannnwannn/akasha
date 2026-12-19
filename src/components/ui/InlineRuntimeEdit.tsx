import { useState } from 'react';
import { Clock, Edit2 } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';

interface InlineRuntimeEditProps {
  item: LibraryItem;
  localRuntime: number | undefined;
  onSave: (val: number) => void | Promise<void>;
}

export const InlineRuntimeEdit = ({
  item,
  localRuntime,
  onSave,
}: InlineRuntimeEditProps) => {
  const { t } = useLang();
  const defaultVal =
    localRuntime || (item.type === 'movie' ? 90 : item.type === 'tv' ? 60 : 20);
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(defaultVal.toString());

  if (!isEditing) {
    return (
      <span
        className="flex items-center gap-1 text-[var(--text-muted)] ml-1 border-l border-[var(--border-color)] pl-2 cursor-pointer hover:text-[var(--primary)] group"
        onClick={(e) => {
          e.stopPropagation();
          setValue(defaultVal.toString());
          setIsEditing(true);
        }}
        title={t('modifier-la-duree')}
      >
        <Clock size={12} /> {defaultVal}m
        <Edit2
          size={10}
          className="opacity-0 group-hover:opacity-100 transition-opacity"
        />
      </span>
    );
  }

  const commit = () => {
    setIsEditing(false);
    const parsed = parseInt(value, 10);
    if (!Number.isNaN(parsed) && parsed !== defaultVal) {
      void onSave(parsed);
    }
  };

  return (
    <span
      className="flex items-center gap-1 text-[var(--text-muted)] ml-1 border-l border-[var(--border-color)] pl-2"
      onClick={(e) => e.stopPropagation()}
    >
      <Clock size={12} />
      <input
        autoFocus
        type="number"
        className="w-10 bg-[var(--bg-base)] text-xs text-[var(--text-main)] border border-[var(--primary)] rounded px-1 outline-none text-center"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setValue(defaultVal.toString());
            setIsEditing(false);
          }
        }}
      />
      m
    </span>
  );
};