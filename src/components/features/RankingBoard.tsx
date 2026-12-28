import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Trophy,
} from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';
import { FORMAT_OPTIONS } from '../../constants/options';
import { CustomSelect } from '../ui/CustomSelect';
import { TypeBadge } from '../ui/TypeBadge';

interface RankingBoardProps {
  items: LibraryItem[];
  onUpdate: (id: string, updates: Partial<LibraryItem>) => void;
  onSelect: (item: LibraryItem) => void;
  allUserTags: string[];
  rankingTagFilter: string;
  setRankingTagFilter: (tag: string) => void;
}

export const RankingBoard = ({
  items,
  onUpdate,
  onSelect,
  allUserTags,
  rankingTagFilter,
  setRankingTagFilter,
}: RankingBoardProps) => {
  const { t } = useLang();
  const [filterType, setFilterType] = useState<string>('all');
  const [isSwapping, setIsSwapping] = useState(false);

  const rankedItems = useMemo(() => {
    return items
      .filter((item) => {
        const ratingMatch = typeof item.rating === 'number';
        const typeMatch = filterType === 'all' || item.type === filterType;
        const tagMatch =
          rankingTagFilter === 'all' ||
          (item.tags ? item.tags.includes(rankingTagFilter) : false);
        return ratingMatch && typeMatch && tagMatch;
      })
      .sort((a, b) => (a.rating ?? 999) - (b.rating ?? 999));
  }, [items, filterType, rankingTagFilter]);

  const handleMove = (
    e: React.MouseEvent,
    index: number,
    direction: 'up' | 'down'
  ) => {
    e.stopPropagation();
    if (isSwapping) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === rankedItems.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const currentItem = rankedItems[index];
    const targetItem = rankedItems[targetIndex];
    if (!currentItem || !targetItem) return;

    setIsSwapping(true);

    const currentRating = currentItem.rating ?? index + 1;
    const targetRating = targetItem.rating ?? targetIndex + 1;

    onUpdate(currentItem.id, { rating: targetRating });
    onUpdate(targetItem.id, { rating: currentRating });

    window.setTimeout(() => setIsSwapping(false), 320);
  };

  const getMedalStyle = (index: number) => {
    if (index === 0) {
      return {
        text: 'text-amber-400',
        bg: 'from-amber-500/20 via-amber-500/5 to-transparent',
        border: 'border-amber-400/45',
        badge: 'bg-amber-400 text-black',
      };
    }
    if (index === 1) {
      return {
        text: 'text-zinc-300',
        bg: 'from-zinc-400/16 via-zinc-400/4 to-transparent',
        border: 'border-zinc-300/35',
        badge: 'bg-zinc-300 text-black',
      };
    }
    if (index === 2) {
      return {
        text: 'text-orange-400',
        bg: 'from-orange-700/22 via-orange-700/5 to-transparent',
        border: 'border-orange-600/35',
        badge: 'bg-orange-500 text-white',
      };
    }
    return {
      text: 'text-[var(--text-muted)]',
      bg: 'from-transparent to-transparent',
      border: 'border-[var(--border-subtle)]',
      badge: 'bg-[var(--surface-3)] text-[var(--text-muted)]',
    };
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
        <div>
          <h2 className="text-lg font-black text-[var(--text-main)] flex items-center gap-2 tracking-tight">
            <Trophy className="text-[var(--gold)]" size={18} />
            {t('nav_ranking')}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {t('organisez-vos-oeuvres-preferees')}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="w-1/2 sm:w-40">
            <CustomSelect
              value={filterType}
              onChange={setFilterType}
              options={FORMAT_OPTIONS}
            />
          </div>
          {allUserTags.length > 0 && (
            <div className="w-1/2 sm:w-40">
              <CustomSelect
                value={rankingTagFilter}
                onChange={setRankingTagFilter}
                options={[
                  { value: 'all', label: t('tous-les-tags') },
                  ...allUserTags.map((tag) => ({
                    value: tag,
                    label: tag,
                  })),
                ]}
              />
            </div>
          )}
        </div>
      </div>

      {rankedItems.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-2)]/50">
          <Trophy
            className="mx-auto mb-4 text-[var(--gold)]/50"
            size={44}
          />
          <h3 className="text-base font-black text-[var(--text-main)] mb-1">
            {t('aucun-classement-trouve')}
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            {t('aucun-classement-trouve-desc')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rankedItems.map((item, index) => {
            const style = getMedalStyle(index);
            const rankNum = String(index + 1).padStart(2, '0');

            return (
              <div
                key={item.id}
                onClick={() => onSelect(item)}
                className={`group cursor-pointer rounded-2xl border bg-gradient-to-r ${style.bg} ${style.border} bg-[var(--surface-2)] p-3 flex items-center gap-3.5 transition-all duration-200 hover:border-[var(--list-accent)]/60 hover:-translate-y-[1px] active:translate-y-0`}
              >
                <div className="w-10 sm:w-12 shrink-0 flex flex-col items-center justify-center">
                  <span
                    className={`font-mono font-black text-xl sm:text-2xl tabular-nums leading-none tracking-tighter ${style.text}`}
                  >
                    {rankNum}
                  </span>
                  {index < 3 && (
                    <span
                      className={`mt-1 text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${style.badge}`}
                    >
                      TOP
                    </span>
                  )}
                </div>

                <div className="w-11 sm:w-14 aspect-[2/3] shrink-0 rounded-lg overflow-hidden bg-[var(--surface-3)] border border-[var(--border-subtle)]">
                  {item.cover_url ? (
                    <img
                      src={String(item.cover_url)}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <BookOpen
                      className="text-[var(--text-faint)] m-auto h-full"
                      size={18}
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <TypeBadge type={String(item.type)} />
                    {item.tags &&
                      item.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[var(--list-accent-soft)] text-[var(--list-accent)]"
                        >
                          {tag}
                        </span>
                      ))}
                  </div>
                  <h3 className="font-extrabold text-sm text-[var(--text-main)] truncate tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5">
                    {String(item.year || 'N/A')}
                  </p>
                </div>

                <div
                  className="flex flex-col gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={(e) => handleMove(e, index, 'up')}
                    disabled={index === 0 || isSwapping}
                    className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--surface-1)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)] disabled:opacity-25 transition-all active:scale-90"
                  >
                    <ChevronUp size={14} strokeWidth={2.75} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleMove(e, index, 'down')}
                    disabled={
                      index === rankedItems.length - 1 || isSwapping
                    }
                    className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--surface-1)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)] disabled:opacity-25 transition-all active:scale-90"
                  >
                    <ChevronDown size={14} strokeWidth={2.75} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};