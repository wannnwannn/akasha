import { memo } from 'react';
import { BookOpen, Heart, Minus, Plus } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { FadeInImage } from '../ui/FadeInImage';

interface MediaCardGridProps {
  item: LibraryItem;
  onOpen: (item: LibraryItem) => void;
  onToggleFavorite: (id: string, currentFav: boolean) => void;
  onUpdateProgress: (item: LibraryItem, delta: number) => void;
}

export const MediaCardGrid = memo(function MediaCardGrid({
  item,
  onOpen,
  onToggleFavorite,
  onUpdateProgress,
}: MediaCardGridProps) {
  const pct = item.total_episodes
    ? Math.min(100, (item.progress / item.total_episodes) * 100)
    : 0;

  const canDec = item.progress > 0;
  const canInc =
    item.total_episodes === null || item.progress < item.total_episodes;

  const btnMinusClass = canDec
    ? 'bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-main)] hover:bg-[var(--glass-bg-hover)] active:scale-[0.92]'
    : 'bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-muted)] opacity-35 pointer-events-none cursor-not-allowed';

  const btnPlusClass = canInc
    ? 'bg-[var(--primary)]/18 border border-[var(--primary-border)] text-[var(--primary-text)] hover:bg-[var(--primary)] hover:text-[var(--primary-contrast)] active:scale-[0.92]'
    : 'bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-muted)] opacity-35 pointer-events-none cursor-not-allowed';

  return (
    <div
      onClick={() => onOpen(item)}
      className="group cursor-pointer rounded-xl overflow-hidden bg-[var(--panel-bg)] border border-[var(--card-border)] hover:border-[var(--glass-border)] flex flex-col h-full transition-colors duration-200 active:scale-[0.98]"
    >
      <div className="relative w-full aspect-[2/3] overflow-hidden rounded-b-none bg-[var(--surface-3)] shrink-0">
        {item.cover_url ? (
          <FadeInImage
            src={String(item.cover_url)}
            alt={item.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <BookOpen
            className="text-[var(--text-faint)] m-auto h-full"
            size={32}
          />
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item.id, !!item.is_favorite);
          }}
          className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center transition-colors active:scale-[0.92]"
          aria-label="Favorite"
        >
          <Heart
            size={14}
            strokeWidth={2.2}
            className={
              item.is_favorite
                ? 'fill-rose-500 text-rose-500'
                : 'text-white'
            }
          />
        </button>

        {item.isAiring && <span className="status-tab">En production</span>}
      </div>

      <div className="px-3 pt-2.5 pb-2.5 flex flex-col gap-2 flex-1 justify-between bg-[var(--panel-bg)]">
        <h3 className="card-title-fade font-bold text-xs text-[var(--text-main)] leading-tight">
          {item.title}
        </h3>

        <div
          className="flex items-center gap-2 w-full mt-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums shrink-0">
            {item.progress}/{item.total_episodes ?? '?'}
          </span>

          <div className="flex-1 h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateProgress(item, -1)}
              disabled={!canDec}
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${btnMinusClass}`}
            >
              <Minus size={14} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => onUpdateProgress(item, 1)}
              disabled={!canInc}
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${btnPlusClass}`}
            >
              <Plus size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});