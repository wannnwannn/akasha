import { memo } from 'react';
import { BookOpen, Heart, Minus, Plus } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { FadeInImage } from '../ui/FadeInImage';

interface MediaCardRowProps {
  item: LibraryItem;
  onOpen: (item: LibraryItem) => void;
  onToggleFavorite: (id: string, currentFav: boolean) => void;
  onUpdateProgress: (item: LibraryItem, delta: number) => void;
}

export const MediaCardRow = memo(function MediaCardRow({
  item,
  onOpen,
  onToggleFavorite,
  onUpdateProgress,
}: MediaCardRowProps) {
  const pct = item.total_episodes
    ? Math.min(100, (item.progress / item.total_episodes) * 100)
    : 0;

  const canDec = item.progress > 0;
  const canInc =
    item.total_episodes === null || item.progress < item.total_episodes;

  const btnMinusClass = canDec
    ? 'bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-main)] hover:bg-[var(--glass-bg-hover)] active:scale-[0.94]'
    : 'bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-muted)] opacity-35 pointer-events-none cursor-not-allowed';

  const btnPlusClass = canInc
    ? 'bg-[var(--primary)]/18 border border-[var(--primary-border)] text-[var(--primary-text)] hover:bg-[var(--primary)] hover:text-[var(--primary-contrast)] active:scale-[0.94]'
    : 'bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-muted)] opacity-35 pointer-events-none cursor-not-allowed';

  return (
    <div
      onClick={() => onOpen(item)}
      className="group cursor-pointer flex items-stretch h-[96px] sm:h-auto rounded-xl overflow-hidden bg-[var(--panel-bg)] border border-[var(--card-border)] transition-colors duration-150 active:scale-[0.99]"
    >
      <div className="w-[68px] shrink-0 aspect-[2/3] self-stretch overflow-hidden bg-[var(--surface-3)] rounded-none">
        {item.cover_url ? (
          <FadeInImage
            src={String(item.cover_url)}
            alt={item.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <BookOpen
            className="text-[var(--text-faint)] m-auto h-full"
            size={20}
          />
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-sm leading-snug text-[var(--text-main)] line-clamp-2">
            {item.title}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.id, !!item.is_favorite);
            }}
            className="shrink-0 p-0.5 text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors active:scale-[0.92]"
            aria-label="Favorite"
          >
            <Heart
              size={15}
              strokeWidth={1.8}
              className={
                item.is_favorite
                  ? 'fill-[var(--primary)] text-[var(--primary)] animate-pop'
                  : ''
              }
            />
          </button>
        </div>

        <div
          className="flex items-center gap-2 w-full"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
            {item.progress}/{item.total_episodes ?? '?'}
          </span>

          <div className="flex-1 h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateProgress(item, -1)}
              disabled={!canDec}
              className={`h-8 w-8 flex items-center justify-center rounded-lg transition-all ${btnMinusClass}`}
            >
              <Minus size={15} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={() => onUpdateProgress(item, 1)}
              disabled={!canInc}
              className={`h-8 w-10 flex items-center justify-center rounded-lg transition-all ${btnPlusClass}`}
            >
              <Plus size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});