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

interface RankingScreenProps {
  items: LibraryItem[];
  onUpdate: (id: string, updates: Partial<LibraryItem>) => void;
  onSelect: (item: LibraryItem) => void;
  allUserTags: string[];
  rankingTagFilter: string;
  setRankingTagFilter: (tag: string) => void;
}

export const RankingScreen = ({
  items,
  onUpdate,
  onSelect,
  allUserTags,
  rankingTagFilter,
  setRankingTagFilter,
}: RankingScreenProps) => {
  const { t } = useLang();
  const [filterType, setFilterType] = useState<string>('all');
  const [isSwapping, setIsSwapping] = useState(false);

  const rankedItems = useMemo(() => {
    return items
      .filter((item) => {
        const ratingMatch = typeof item.rating === 'number';
        const typeMatch =
          filterType === 'all' || item.type === filterType;
        const tagMatch =
          rankingTagFilter === 'all' ||
          (item.tags ? item.tags.includes(rankingTagFilter) : false);
        return ratingMatch && typeMatch && tagMatch;
      })
      .sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0));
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

    const newCurrentRating = targetItem.rating;
    const newTargetRating = currentItem.rating;

    onUpdate(currentItem.id, { rating: newCurrentRating });
    onUpdate(targetItem.id, { rating: newTargetRating });

    window.setTimeout(() => setIsSwapping(false), 350);
  };

  const getRankStyle = (index: number) => {
    if (index === 0) {
      return 'bg-gradient-to-br from-yellow-400 to-orange-500 text-white border-yellow-500';
    }
    if (index === 1) {
      return 'bg-gradient-to-br from-gray-300 to-gray-400 text-gray-900 border-gray-400';
    }
    if (index === 2) {
      return 'bg-gradient-to-br from-amber-700 to-amber-900 text-white border-amber-800';
    }
    return 'bg-[var(--panel-bg-alt)] border-[var(--border-color)] text-[var(--text-main)]';
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="sticky top-0 sm:top-24 z-10 bg-[var(--bg-base)]/90 backdrop-blur-xl pb-4 pt-4 border-b border-[var(--border-color)] -mx-4 px-4 sm:mx-0 sm:px-0 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[var(--text-main)] flex items-center gap-2">
            <Trophy className="text-amber-500" /> {t('nav_ranking')}
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {t('organisez-vos-oeuvres-preferees')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="w-full sm:w-44">
            <CustomSelect
              value={filterType}
              onChange={setFilterType}
              options={FORMAT_OPTIONS}
              className="bg-[var(--panel-bg)] border border-[var(--border-color)] shadow-sm"
            />
          </div>

          {allUserTags.length > 0 && (
            <div className="w-full sm:w-44">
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
                className="bg-[var(--panel-bg)] border border-[var(--border-color)] shadow-sm"
              />
            </div>
          )}
        </div>
      </div>

      {rankedItems.length === 0 ? (
        <div className="text-center py-20 text-[var(--text-muted)] animate-in fade-in">
          <Trophy className="mx-auto mb-6 opacity-30" size={64} />
          <h2 className="text-xl font-black text-[var(--text-main)] mb-2">
            {t('aucun-classement-trouve')}
          </h2>
          <p className="text-sm font-medium max-w-md mx-auto">
            {t('aucun-classement-trouve-desc')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {rankedItems.map((item, index) => {
            const rankStyle = getRankStyle(index);
            const rankNumber = String(index + 1).padStart(2, '0');

            return (
              <div
                key={item.id}
                onClick={() => onSelect(item)}
                className={`group cursor-pointer rounded-2xl overflow-hidden border hover:shadow-lg transition-all flex items-stretch h-28 sm:h-32 ${rankStyle} ${
                  index > 2 ? 'hover:border-[var(--primary)]' : ''
                }`}
              >
                <div className="w-20 sm:w-28 shrink-0 flex items-center justify-center border-r border-black/10">
                  <span className="text-4xl sm:text-5xl font-black tracking-tighter opacity-90">
                    {rankNumber}
                  </span>
                </div>

                <div className="flex-1 flex items-center gap-4 bg-[var(--panel-bg)] text-[var(--text-main)]">
                  <div className="h-full aspect-[2/3] shrink-0 bg-[var(--bg-base)] border-r border-[var(--border-color)]">
                    {item.cover_url ? (
                      <img
                        src={String(item.cover_url)}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookOpen
                        className="text-[var(--text-muted)] m-auto h-full"
                        size={24}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 pr-4 py-2 flex flex-col justify-center">
                    <div className="flex flex-wrap gap-1 items-center">
                      <TypeBadge type={String(item.type)} />
                      {item.tags &&
                        item.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="text-[9px] bg-[var(--primary)]/10 text-[var(--primary)] px-1.5 py-0.5 rounded font-bold"
                          >
                            {tag}
                          </span>
                        ))}
                    </div>
                    <h3 className="font-bold text-sm sm:text-base line-clamp-1 mt-1">
                      {String(item.title)}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] font-medium mt-0.5">
                      {String(item.year || 'N/A')}
                    </p>
                  </div>
                </div>

                <div
                  className="w-16 sm:w-20 shrink-0 bg-[var(--panel-bg-alt)] border-l border-[var(--border-color)] flex flex-col items-center justify-center p-2 gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={(e) => handleMove(e, index, 'up')}
                    disabled={index === 0 || isSwapping}
                    className="w-full flex-1 flex items-center justify-center bg-[var(--bg-base)] border border-[var(--border-color)] hover:border-emerald-500 hover:text-emerald-500 text-[var(--text-muted)] disabled:opacity-30 disabled:hover:border-[var(--border-color)] disabled:hover:text-[var(--text-muted)] rounded-lg transition-colors"
                  >
                    <ChevronUp strokeWidth={3} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleMove(e, index, 'down')}
                    disabled={
                      index === rankedItems.length - 1 || isSwapping
                    }
                    className="w-full flex-1 flex items-center justify-center bg-[var(--bg-base)] border border-[var(--border-color)] hover:border-red-500 hover:text-red-500 text-[var(--text-muted)] disabled:opacity-30 disabled:hover:border-[var(--border-color)] disabled:hover:text-[var(--text-muted)] rounded-lg transition-colors"
                  >
                    <ChevronDown strokeWidth={3} />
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