import { BookOpen, Minus, PlayCircle, Plus } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';

interface PersistentPlayerProps {
  item: LibraryItem | null;
  onUpdate: (item: LibraryItem, delta: number) => void;
}

export const PersistentPlayer = ({ item, onUpdate }: PersistentPlayerProps) => {
  const { t } = useLang();
  if (!item) return null;

  const progressPercent = item.total_episodes
    ? Math.min(100, (item.progress / item.total_episodes) * 100)
    : 0;

  const canDecrement = item.progress > 0;
  const canIncrement =
    item.total_episodes == null || item.progress < item.total_episodes;

  return (
    <div className="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-40 animate-in slide-in-from-bottom-10 fade-in duration-300">
      <div className="bg-[var(--panel-bg)]/95 backdrop-blur-xl border border-[var(--border-color)] shadow-2xl shadow-[var(--shadow-color)] rounded-2xl overflow-hidden flex items-center p-3 gap-4 relative">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            background: `linear-gradient(90deg, var(--primary) ${progressPercent}%, transparent ${progressPercent}%)`,
          }}
        />

        <div className="w-12 h-16 shrink-0 rounded-lg overflow-hidden bg-[var(--bg-base)] shadow-md z-10 border border-[var(--border-color)]">
          {item.cover_url ? (
            <img
              src={String(item.cover_url)}
              alt={item.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <BookOpen
              className="text-[var(--text-muted)] m-auto h-full"
              size={20}
            />
          )}
        </div>

        <div className="flex-1 min-w-0 z-10">
          <p className="text-[10px] text-[var(--primary)] font-bold uppercase tracking-wider mb-0.5 flex items-center gap-1">
            <PlayCircle size={10} />
            {t('reprendre')}
          </p>
          <h4 className="font-bold text-[var(--text-main)] text-sm line-clamp-1 truncate">
            {String(item.title)}
          </h4>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-xs font-mono font-bold text-[var(--text-muted)]">
              {item.progress} / {item.total_episodes || '?'}
            </span>
            <div className="flex-1 h-1.5 bg-[var(--bg-base)] rounded-full overflow-hidden border border-[var(--border-color)]">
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
            className="w-10 h-10 flex items-center justify-center bg-[var(--bg-base)] hover:bg-[var(--border-color)] text-[var(--text-main)] border border-[var(--border-color)] rounded-xl disabled:opacity-50 transition-colors"
            title={t('progression')}
          >
            <Minus size={18} strokeWidth={3} />
          </button>
          <button
            type="button"
            onClick={() => onUpdate(item, 1)}
            disabled={!canIncrement}
            className="w-12 h-12 flex items-center justify-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl shadow-lg shadow-[var(--shadow-color)] disabled:opacity-50 transition-transform active:scale-95"
            title={t('progression')}
          >
            <Plus size={24} strokeWidth={3} />
          </button>
        </div>
      </div>
    </div>
  );
};