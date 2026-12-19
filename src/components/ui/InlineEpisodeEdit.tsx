import { useState } from 'react';
import { Edit2 } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';

interface InlineEpisodeEditProps {
  item: LibraryItem;
  onSave: (id: string, total: number | null) => void | Promise<void>;
}

export const InlineEpisodeEdit = ({
  item,
  onSave,
}: InlineEpisodeEditProps) => {
  const { t } = useLang();
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(item.total_episodes?.toString() ?? '');

  if (!isEditing) {
    return (
      <div
        className="flex items-center gap-2 text-xs font-mono text-[var(--text-muted)] cursor-pointer hover:text-[var(--primary)] group py-1"
        onClick={(e) => {
          e.stopPropagation();
          setValue(item.total_episodes?.toString() ?? '');
          setIsEditing(true);
        }}
        title={t('modifier-le-total-episodes')}
      >
        <span>
          {item.progress} / {item.total_episodes ? item.total_episodes : '?'}
        </span>
        <Edit2
          size={12}
          className="opacity-0 group-hover:opacity-100 transition-opacity"
        />
      </div>
    );
  }

  const commit = () => {
    setIsEditing(false);
    const parsed = parseInt(value, 10);
    const nextTotal = Number.isNaN(parsed) ? null : parsed;
    if (nextTotal !== item.total_episodes) {
      void onSave(item.id, nextTotal);
    }
  };

  return (
    <div
      className="flex items-center gap-1 py-1"
      onClick={(e) => e.stopPropagation()}
    >
      <span className="text-xs font-mono text-[var(--text-muted)]">
        {item.progress}{' '}
      </span>
      <input
        autoFocus
        type="number"
        min={item.progress}
        className="w-12 bg-[var(--bg-base)] text-xs text-[var(--text-main)] border border-[var(--primary)] rounded px-1 outline-none text-center"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setValue(item.total_episodes?.toString() ?? '');
            setIsEditing(false);
          }
        }}
      />
    </div>
  );
};