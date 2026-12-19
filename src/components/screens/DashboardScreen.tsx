import type { RefObject } from 'react';
import { Bell, BookOpen, Heart, Minus, Plus } from 'lucide-react';
import type { LibraryFilterTab, LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';
import { STATUS_CONFIG } from '../../constants/statusConfig';
import { FORMAT_OPTIONS } from '../../constants/options';
import { FILTER_TABS } from '../../hooks/useFilters';
import { CustomSelect } from '../ui/CustomSelect';
import { TypeBadge } from '../ui/TypeBadge';
import { FadeInImage } from '../ui/FadeInImage';
import { InlineEpisodeEdit } from '../ui/InlineEpisodeEdit';
import { RemindersList } from '../features/RemindersList';

interface DashboardScreenProps {
  userLibrary: LibraryItem[];
  isLibraryLoading: boolean;
  activeFilter: LibraryFilterTab;
  changeFilter: (f: LibraryFilterTab) => void;
  filterDirection: 'left' | 'right';
  formatFilter: string;
  setFormatFilter: (v: string) => void;
  tagFilter: string;
  setTagFilter: (v: string) => void;
  allUserTags: string[];
  tabsRef: RefObject<(HTMLButtonElement | null)[]>;
  indicatorStyle: { left: number; width: number; color: string };
  filteredLibrary: LibraryItem[];
  updateProgress: (item: LibraryItem, delta: number) => void | Promise<unknown>;
  onLibraryUpdate: (id: string, updates: Partial<LibraryItem>) => void | Promise<unknown>;
  setSelectedMedia: (m: LibraryItem) => void;
  onToggleFavorite: (id: string, currentFav: boolean) => void | Promise<unknown>;
}

export const DashboardScreen = ({
  userLibrary,
  isLibraryLoading,
  activeFilter,
  changeFilter,
  filterDirection,
  formatFilter,
  setFormatFilter,
  tagFilter,
  setTagFilter,
  allUserTags,
  tabsRef,
  indicatorStyle,
  filteredLibrary,
  updateProgress,
  onLibraryUpdate,
  setSelectedMedia,
  onToggleFavorite,
}: DashboardScreenProps) => {
  const { t } = useLang();

  const countForFilter = (fld: LibraryFilterTab): number => {
    return userLibrary.filter((i) => {
      if (fld === 'reminders') {
        return i.reminder_day !== null && i.reminder_time !== null;
      }
      const formatMatch = formatFilter === 'all' || i.type === formatFilter;
      const tagMatch =
        tagFilter === 'all' ||
        (i.tags ? i.tags.includes(tagFilter) : false);
      if (fld === 'favorites') {
        return i.is_favorite === true && formatMatch && tagMatch;
      }
      return i.status === fld && formatMatch && tagMatch;
    }).length;
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-2">
        <div className="flex gap-1 overflow-x-auto w-full sm:w-auto custom-scrollbar px-1 pt-1 relative pb-0.5">
          <div
            className="absolute bottom-[1px] top-1 transition-all duration-300 ease-out z-0 border-t-2 border-x rounded-t-xl bg-[var(--panel-bg)]"
            style={{
              left: indicatorStyle.left,
              width: indicatorStyle.width,
              borderColor: indicatorStyle.color,
            }}
          />

          {FILTER_TABS.map((fld, idx) => {
            const isActive = activeFilter === fld;
            const count = countForFilter(fld);
            const config = STATUS_CONFIG[fld];

            return (
              <button
                key={fld}
                type="button"
                ref={(el) => {
                  tabsRef.current[idx] = el;
                }}
                onClick={() => changeFilter(fld)}
                className={`relative z-10 whitespace-nowrap px-5 py-2.5 rounded-t-xl text-sm font-bold transition-colors border-t-2 border-transparent border-x border-x-transparent ${
                  isActive
                    ? 'text-[var(--text-main)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--border-color)]/30 border-b-2 border-b-[var(--border-color)]/0'
                }`}
              >
                {fld === 'favorites' && (
                  <Heart
                    size={14}
                    className={`inline mr-1 ${
                      isActive ? 'fill-[var(--text-main)]' : ''
                    }`}
                  />
                )}
                {fld === 'reminders' && (
                  <Bell
                    size={14}
                    className={`inline mr-1 ${
                      isActive ? 'text-amber-500' : ''
                    }`}
                  />
                )}
                {t(config.labelKey)}{' '}
                <span className="ml-1.5 opacity-50 font-medium">{count}</span>
              </button>
            );
          })}
        </div>

        <div
          className={`flex gap-2 shrink-0 w-full sm:w-auto z-10 transition-opacity duration-300 ${
            activeFilter === 'reminders'
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100'
          }`}
        >
          <div className="w-1/2 sm:w-40">
            <CustomSelect
              value={formatFilter}
              onChange={setFormatFilter}
              options={FORMAT_OPTIONS}
              className="bg-[var(--panel-bg)] border border-[var(--border-color)] hover:border-[var(--primary)] shadow-sm"
            />
          </div>

          {allUserTags.length > 0 && (
            <div className="w-1/2 sm:w-40">
              <CustomSelect
                value={tagFilter}
                onChange={setTagFilter}
                options={[
                  { value: 'all', label: t('tous-les-tags') },
                  ...allUserTags.map((tag) => ({
                    value: tag,
                    label: tag,
                  })),
                ]}
                className="bg-[var(--panel-bg)] border border-[var(--border-color)] hover:border-[var(--primary)] shadow-sm"
              />
            </div>
          )}
        </div>
      </div>

      <div
        className={`p-4 sm:p-6 rounded-b-2xl rounded-tr-2xl border ${
          STATUS_CONFIG[activeFilter].containerBg
        } ${STATUS_CONFIG[activeFilter].containerBorder} transition-colors duration-300`}
      >
        <div
          key={activeFilter}
          className={`w-full ${
            filterDirection === 'right'
              ? 'animate-page-right'
              : 'animate-page-left'
          }`}
        >
          {activeFilter === 'reminders' ? (
            <RemindersList
              items={filteredLibrary}
              onUpdate={(id, updates) => void onLibraryUpdate(id, updates)}
              onSelect={setSelectedMedia}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
              {isLibraryLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className="animate-breathe flex flex-row sm:flex-col bg-[var(--bg-base)]/50 rounded-2xl overflow-hidden border border-[var(--border-color)] h-[140px] sm:h-auto sm:aspect-[2/3] shadow-md"
                  >
                    <div className="w-28 sm:w-full h-full sm:h-[70%] bg-[var(--border-color)]/30 shrink-0 border-r sm:border-b sm:border-r-0 border-[var(--border-color)]" />
                    <div className="flex-1 p-3.5 sm:p-4 flex flex-col gap-3">
                      <div className="h-4 bg-[var(--border-color)]/30 rounded w-3/4" />
                      <div className="h-3 bg-[var(--border-color)]/30 rounded w-1/2 mt-auto" />
                    </div>
                  </div>
                ))
              ) : (
                <>
                  {filteredLibrary.map((item) => {
                    const progressPercent = item.total_episodes
                      ? Math.min(
                          100,
                          (item.progress / item.total_episodes) * 100
                        )
                      : 0;

                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedMedia(item)}
                        className="cursor-pointer bg-[var(--bg-base)]/80 backdrop-blur-sm rounded-2xl overflow-hidden border border-[var(--border-color)] group hover:border-[var(--primary)] transition-all flex flex-row sm:flex-col relative h-[140px] sm:h-auto shadow-md"
                      >
                        <div className="w-28 sm:w-full shrink-0 relative bg-[var(--bg-base)] sm:aspect-[2/3] overflow-hidden border-r sm:border-b sm:border-r-0 border-[var(--border-color)]">
                          {item.cover_url ? (
                            <FadeInImage
                              src={String(item.cover_url)}
                              alt={item.title}
                              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105"
                            />
                          ) : (
                            <BookOpen
                              className="text-[var(--text-muted)] m-auto h-full"
                              size={40}
                            />
                          )}

                          <div className="absolute top-2 left-2 hidden sm:block z-10">
                            <TypeBadge type={item.type} />
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onToggleFavorite(
                                item.id,
                                !!item.is_favorite
                              );
                            }}
                            className="absolute top-2 right-2 z-20 p-2 bg-black/40 hover:bg-black/60 backdrop-blur-md rounded-full text-white transition-all border border-white/10"
                          >
                            <Heart
                              size={16}
                              className={
                                item.is_favorite
                                  ? 'fill-rose-500 text-rose-500'
                                  : 'text-white'
                              }
                            />
                          </button>

                          <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-base)] via-transparent to-transparent opacity-80 sm:hidden" />
                        </div>

                        <div className="p-3.5 sm:p-4 flex flex-col flex-1 min-w-0 justify-between gap-3 bg-[var(--bg-base)]/80 z-10">
                          <div className="flex flex-col">
                            <h3 className="font-bold text-[var(--text-main)] text-sm sm:text-base line-clamp-2 leading-tight mb-1">
                              {item.title}
                            </h3>
                            <div
                              className="w-fit"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <InlineEpisodeEdit
                                item={item}
                                onSave={async (id, newTotal) => {
                                  await onLibraryUpdate(id, {
                                    total_episodes: newTotal,
                                  });
                                }}
                              />
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-3 w-full mt-auto"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex-1 h-1.5 sm:h-2 bg-[var(--border-color)] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[var(--primary)] rounded-full transition-all duration-300"
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>

                            <div className="flex flex-row gap-1.5 items-center shrink-0">
                              <button
                                type="button"
                                onClick={() => void updateProgress(item, -1)}
                                disabled={item.progress <= 0}
                                className="p-2 sm:p-2 bg-[var(--panel-bg)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors disabled:opacity-50"
                              >
                                <Minus size={18} strokeWidth={3} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void updateProgress(item, 1)}
                                disabled={
                                  item.total_episodes !== null &&
                                  item.progress >= item.total_episodes
                                }
                                className="w-10 h-10 flex items-center justify-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] rounded-xl text-white transition-transform active:scale-95 shadow-lg shadow-[var(--shadow-color)] disabled:opacity-50"
                              >
                                <Plus size={20} strokeWidth={3} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {filteredLibrary.length === 0 && !isLibraryLoading && (
                    <div className="col-span-full py-20 text-center text-[var(--text-muted)] font-medium">
                      {t('aucun-media-trouve-avec-ces-filtres')}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};