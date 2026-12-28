import { BookOpen, Minus, PlayCircle, Plus } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';

interface PersistentPlayerProps {
  item: LibraryItem | null;
  onUpdate: (item: LibraryItem, delta: number) => void;
  variant?: 'floating' | 'dock';
}

export const PersistentPlayer = ({
  item,
  onUpdate,
  variant = 'floating',
}: PersistentPlayerProps) => {
  const { t } = useLang();
  if (!item) return null;

  const progressPercent = item.total_episodes
    ? Math.min(100, (item.progress / item.total_episodes) * 100)
    : 0;

  const canDecrement = item.progress > 0;
  const canIncrement =
    item.total_episodes == null || item.progress < item.total_episodes;

  const outerClass =
    variant === 'floating'
      ? 'fixed bottom-6 right-4 md:right-6 z-40 w-80 max-w-[calc(100vw-2rem)]'
      : 'relative w-full';

  return (
    <div className={outerClass}>
      <div
        className="backdrop-blur-md border border-[var(--border-color)] text-[var(--text-main)] shadow-[0_8px_24px_var(--shadow-color)] rounded-xl overflow-hidden flex items-center p-2.5 gap-3 relative"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--panel-bg) 95%, transparent)',
        }}
      >
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            background: `linear-gradient(90deg, var(--primary) ${progressPercent}%, transparent ${progressPercent}%)`,
          }}
        />

        <div className="w-10 h-14 shrink-0 rounded-lg overflow-hidden bg-[var(--surface-3)] z-10 border border-[var(--border-color)]">
          {item.cover_url ? (
            <img
              src={String(item.cover_url)}
              alt={item.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <BookOpen
              className="text-[var(--text-muted)] m-auto h-full"
              size={18}
            />
          )}
        </div>

        <div className="flex-1 min-w-0 z-10">
          <p className="text-[9px] text-[var(--primary-text)] font-extrabold uppercase tracking-widest mb-0.5 flex items-center gap-1">
            <PlayCircle size={10} />
            {t('reprendre')}
          </p>
          <h4 className="font-extrabold text-[var(--text-main)] text-xs truncate tracking-tight">
            {String(item.title)}
          </h4>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-[11px] font-mono font-bold text-[var(--text-muted)] tabular-nums">
              {item.progress}/{item.total_episodes ?? '?'}
            </span>
            <div className="flex-1 h-1 bg-[var(--track-bg)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--primary)] rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 z-10">
          <button
            type="button"
            onClick={() => onUpdate(item, -1)}
            disabled={!canDecrement}
            aria-label={t('progression')}
            className="w-8 h-8 flex items-center justify-center bg-[var(--surface-2)] hover:bg-[var(--surface-hover)] text-[var(--text-main)] border border-[var(--border-color)] rounded-lg disabled:opacity-35 transition-all active:scale-[0.94]"
          >
            <Minus size={14} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={() => onUpdate(item, 1)}
            disabled={!canIncrement}
            aria-label={t('progression')}
            className="w-10 h-10 flex items-center justify-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-contrast)] border border-[var(--primary-border)] rounded-lg disabled:opacity-35 transition-all active:scale-[0.94]"
          >
            <Plus size={16} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </div>
  );
};