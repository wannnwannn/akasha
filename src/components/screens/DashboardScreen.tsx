import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Bell, Check, ChevronRight, Heart, Trophy } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import type { DashboardMode } from '../../utils/listPalette';
import type { DashboardViewMode } from '../../hooks/useFilters';
import { getListPalette } from '../../utils/listPalette';
import { useLang } from '../../contexts/LangContext';
import { FORMAT_OPTIONS } from '../../constants/options';
import { MediaCardRow } from '../features/MediaCardRow';
import { MediaCardGrid } from '../features/MediaCardGrid';
import { RankingBoard } from '../features/RankingBoard';
import { RemindersList } from '../features/RemindersList';

interface DashboardScreenProps {
  userLibrary: LibraryItem[];
  isLibraryLoading: boolean;
  activeFilter: DashboardMode;
  changeFilter: (f: DashboardMode) => void;
  filterDirection: 'left' | 'right';
  formatFilter: string;
  setFormatFilter: (v: string) => void;
  tagFilter: string;
  setTagFilter: (v: string) => void;
  rankingTagFilter: string;
  setRankingTagFilter: (v: string) => void;
  allUserTags: string[];
  tabsRef: RefObject<(HTMLButtonElement | null)[]>;
  filteredLibrary: LibraryItem[];
  dashboardViewMode: DashboardViewMode;
  updateProgress: (item: LibraryItem, delta: number) => void | Promise<unknown>;
  onLibraryUpdate: (id: string, updates: Partial<LibraryItem>) => void | Promise<unknown>;
  setSelectedMedia: (m: LibraryItem) => void;
  onToggleFavorite: (id: string, currentFav: boolean) => void | Promise<unknown>;
  isScrolled?: boolean;
}

const CIRCLE_TABS: DashboardMode[] = ['reminders', 'favorites', 'ranking'];
const TEXT_TABS: DashboardMode[] = [
  'watching',
  'planning',
  'completed',
  'on_hold',
];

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
  rankingTagFilter,
  setRankingTagFilter,
  allUserTags,
  tabsRef,
  filteredLibrary,
  dashboardViewMode,
  updateProgress,
  onLibraryUpdate,
  setSelectedMedia,
  onToggleFavorite,
  isScrolled = false,
}: DashboardScreenProps) => {
  void tabsRef;
  const { t } = useLang();
  const palette = getListPalette(activeFilter);

  const [isFormatOpen, setIsFormatOpen] = useState(false);
  const [isTagOpen, setIsTagOpen] = useState(false);
  const formatRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);

  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const [canTabsLeft, setCanTabsLeft] = useState(false);
  const [canTabsRight, setCanTabsRight] = useState(false);

  const updateTabsScroll = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanTabsLeft(el.scrollLeft > 2);
    setCanTabsRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    updateTabsScroll();
    const el = tabsScrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateTabsScroll, { passive: true });
    window.addEventListener('resize', updateTabsScroll);
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateTabsScroll)
        : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', updateTabsScroll);
      window.removeEventListener('resize', updateTabsScroll);
      ro?.disconnect();
    };
  }, [updateTabsScroll]);

  useEffect(() => {
    updateTabsScroll();
  }, [activeFilter, updateTabsScroll]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeFilter]);

  useEffect(() => {
    if (!isFormatOpen && !isTagOpen) return;
    const handlePointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (formatRef.current && !formatRef.current.contains(target)) {
        setIsFormatOpen(false);
      }
      if (tagRef.current && !tagRef.current.contains(target)) {
        setIsTagOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFormatOpen(false);
        setIsTagOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('touchstart', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('touchstart', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isFormatOpen, isTagOpen]);

  const counts = useMemo<Record<DashboardMode, number>>(() => {
    const c: Record<DashboardMode, number> = {
      reminders: 0,
      favorites: 0,
      ranking: 0,
      watching: 0,
      planning: 0,
      completed: 0,
      on_hold: 0,
    };
    for (const i of userLibrary) {
      if (i.reminder_day !== null && i.reminder_time !== null) c.reminders++;
      if (i.is_favorite === true) c.favorites++;
      if (typeof i.rating === 'number') c.ranking++;
      if (i.status === 'watching') c.watching++;
      else if (i.status === 'planning') c.planning++;
      else if (i.status === 'completed') c.completed++;
      else if (i.status === 'on_hold') c.on_hold++;
    }
    return c;
  }, [userLibrary]);

  const handleCardFavorite = useCallback(
    (id: string, fav: boolean) => {
      void onToggleFavorite(id, fav);
    },
    [onToggleFavorite]
  );

  const handleCardProgress = useCallback(
    (it: LibraryItem, delta: number) => {
      void updateProgress(it, delta);
    },
    [updateProgress]
  );

  const handleRankingUpdate = useCallback(
    (id: string, updates: Partial<LibraryItem>) => {
      void onLibraryUpdate(id, updates);
    },
    [onLibraryUpdate]
  );

  const showFilters =
    activeFilter !== 'reminders' && activeFilter !== 'ranking';

  const formatLabel = (val: string) => {
    const opt = FORMAT_OPTIONS.find((o) => o.value === val);
    if (!opt) return t('type_all');
    return opt.label ?? (opt.labelKey ? t(opt.labelKey) : opt.value);
  };

  const formatOptions = useMemo(() => FORMAT_OPTIONS, []);

  const tagOptions = useMemo(
    () => [
      { value: 'all', label: t('tous-les-tags') },
      ...allUserTags.map((tag) => ({ value: tag, label: tag })),
    ],
    [allUserTags, t]
  );

  return (
    <div
      className="relative w-full bg-transparent transition-colors duration-500"
      style={
        {
          '--aurora-1': palette.aurora1,
          '--aurora-2': palette.aurora2,
          '--aurora-3': palette.aurora3,
          '--list-rgb': palette.rgb,
          '--list-accent': palette.accent,
          '--list-accent-soft': palette.soft,
          transition:
            '--aurora-1 700ms cubic-bezier(0.22, 1, 0.36, 1), --aurora-2 700ms cubic-bezier(0.22, 1, 0.36, 1), --aurora-3 700ms cubic-bezier(0.22, 1, 0.36, 1)',
        } as React.CSSProperties
      }
    >
      <div
        aria-hidden="true"
        className="akasha-aurora-container"
        style={{ height: '420px' }}
      >
        <div className="akasha-aurora-ribbon akasha-aurora-ribbon-1" />
        <div className="akasha-aurora-ribbon akasha-aurora-ribbon-2" />
        <div className="akasha-aurora-ribbon akasha-aurora-ribbon-3" />
      </div>

      <div className="relative z-10 w-full md:pt-[var(--navbar-height)]">
        <div
          className={`sticky top-0 md:top-[calc(var(--navbar-height)-1px)] z-30 w-full transition-[background-color,padding] duration-200 ${
            isScrolled
              ? 'backdrop-blur-md pb-3 pt-[calc(0.75rem+1px)]'
              : 'pb-3 pt-[calc(0.5rem+env(safe-area-inset-top))] md:pt-[calc(0.75rem+1px)]'
          }`}
          style={{
            backgroundColor: isScrolled
              ? 'color-mix(in srgb, var(--bg-base) 96%, transparent)'
              : 'transparent',
          }}
        >
          <div className="akasha-container">
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between xl:gap-6 w-full">
              <div className="flex-1 min-w-0">
                <div
                  className="akasha-tabs-rail-wrap"
                  data-fade-left={canTabsLeft ? 'true' : 'false'}
                  data-fade-right={canTabsRight ? 'true' : 'false'}
                >
                  <div
                    ref={tabsScrollRef}
                    className="flex items-center gap-2 overflow-x-auto no-scrollbar py-3 pr-4"
                  >
                    {CIRCLE_TABS.map((mode) => {
                      const isActive = activeFilter === mode;
                      const count = counts[mode] ?? 0;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => changeFilter(mode)}
                          aria-label={
                            mode === 'reminders'
                              ? t('status_reminders')
                              : mode === 'favorites'
                              ? t('status_favorites')
                              : t('nav_ranking')
                          }
                          aria-pressed={isActive}
                          className={`relative w-9 h-9 shrink-0 rounded-full flex items-center justify-center border backdrop-blur-md transition-all duration-200 active:scale-90 ${
                            isActive
                              ? 'bg-[var(--text-main)] text-[var(--bg-base)] border-[var(--text-main)]'
                              : 'bg-[var(--glass-bg)] border-[var(--glass-border)] text-[var(--text-main)]/80 hover:bg-[var(--glass-bg-hover)]'
                          }`}
                        >
                          {mode === 'reminders' && (
                            <Bell size={15} strokeWidth={2} />
                          )}
                          {mode === 'favorites' && (
                            <Heart
                              size={15}
                              strokeWidth={2}
                              className={
                                isActive ? 'fill-[var(--bg-base)]' : ''
                              }
                            />
                          )}
                          {mode === 'ranking' && (
                            <Trophy size={15} strokeWidth={2} />
                          )}
                          {count > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center bg-[var(--primary)] text-[var(--primary-contrast)] border border-[var(--bg-base)] tabular-nums">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <span
                      aria-hidden="true"
                      className="h-6 w-px bg-[var(--border-color)] shrink-0 mx-1"
                    />

                    {TEXT_TABS.map((mode) => {
                      const isActive = activeFilter === mode;
                      const label =
                        mode === 'watching'
                          ? t('status_watching')
                          : mode === 'planning'
                          ? t('status_planning')
                          : mode === 'completed'
                          ? t('status_completed')
                          : t('status_on_hold');
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => changeFilter(mode)}
                          aria-pressed={isActive}
                          className={`shrink-0 h-9 px-4 rounded-full text-xs font-bold whitespace-nowrap backdrop-blur-md transition-all duration-200 active:scale-95 border ${
                            isActive
                              ? 'bg-[var(--text-main)] text-[var(--bg-base)] border-[var(--text-main)]'
                              : 'bg-[var(--glass-bg)] border-[var(--glass-border)] text-[var(--text-main)]/80 hover:bg-[var(--glass-bg-hover)]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {showFilters && (
                <div className="mt-2 grid grid-cols-2 gap-2.5 xl:mt-0 xl:flex xl:items-center xl:gap-3 shrink-0">
                  <div
                    className="relative w-full xl:w-[220px] shrink-0"
                    ref={formatRef}
                  >
                    <button
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={isFormatOpen}
                      onClick={() => {
                        setIsFormatOpen((v) => !v);
                        setIsTagOpen(false);
                      }}
                      className="w-full h-11 flex items-center justify-between rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md px-3.5 text-xs font-bold text-[var(--text-main)] transition-colors hover:bg-[var(--glass-bg-hover)] focus:border-[var(--primary)] active:scale-[0.99]"
                    >
                      <span className="truncate">
                        {formatLabel(formatFilter)}
                      </span>
                      <ChevronRight
                        size={14}
                        className={`text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${
                          isFormatOpen ? 'rotate-90' : ''
                        }`}
                      />
                    </button>

                    {isFormatOpen && (
                      <ul
                        role="listbox"
                        className="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[var(--panel-bg)] border border-[var(--glass-border)] rounded-xl shadow-[0_8px_24px_var(--shadow-color)] py-1 max-h-64 overflow-y-auto custom-scrollbar"
                      >
                        {formatOptions.map((opt) => {
                          const label =
                            opt.label ??
                            (opt.labelKey ? t(opt.labelKey) : opt.value);
                          const isSelected = formatFilter === opt.value;
                          return (
                            <li
                              key={opt.value}
                              role="option"
                              aria-selected={isSelected}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setFormatFilter(opt.value);
                                  setIsFormatOpen(false);
                                }}
                                className={`w-full text-left px-3.5 py-2.5 text-xs font-semibold transition-colors flex items-center justify-between ${
                                  isSelected
                                    ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]'
                                    : 'text-[var(--text-main)] hover:bg-[var(--surface-2)]'
                                }`}
                              >
                                <span>{label}</span>
                                {isSelected && <Check size={12} />}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {allUserTags.length > 0 && (
                    <div
                      className="relative w-full xl:w-[220px] shrink-0"
                      ref={tagRef}
                    >
                      <button
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={isTagOpen}
                        onClick={() => {
                          setIsTagOpen((v) => !v);
                          setIsFormatOpen(false);
                        }}
                        className="w-full h-11 flex items-center justify-between rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md px-3.5 text-xs font-bold text-[var(--text-main)] transition-colors hover:bg-[var(--glass-bg-hover)] focus:border-[var(--primary)] active:scale-[0.99]"
                      >
                        <span className="truncate">
                          {tagFilter === 'all' ? t('tous-les-tags') : tagFilter}
                        </span>
                        <ChevronRight
                          size={14}
                          className={`text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${
                            isTagOpen ? 'rotate-90' : ''
                          }`}
                        />
                      </button>

                      {isTagOpen && (
                        <ul
                          role="listbox"
                          className="absolute z-30 right-0 left-auto top-full mt-1.5 w-full sm:w-[220px] bg-[var(--panel-bg)] border border-[var(--glass-border)] rounded-xl shadow-[0_8px_24px_var(--shadow-color)] py-1 max-h-64 overflow-y-auto custom-scrollbar"
                        >
                          {tagOptions.map((opt) => {
                            const isSelected = tagFilter === opt.value;
                            return (
                              <li
                                key={opt.value}
                                role="option"
                                aria-selected={isSelected}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTagFilter(opt.value);
                                    setIsTagOpen(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-2.5 text-xs font-semibold transition-colors flex items-center justify-between ${
                                    isSelected
                                      ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]'
                                      : 'text-[var(--text-main)] hover:bg-[var(--surface-2)]'
                                  }`}
                                >
                                  <span>{opt.label}</span>
                                  {isSelected && <Check size={12} />}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="akasha-container pt-4">
          <div
            key={activeFilter}
            className={`w-full ${
              filterDirection === 'right'
                ? 'animate-page-right'
                : 'animate-page-left'
            }`}
          >
            {activeFilter === 'ranking' ? (
              <RankingBoard
                items={userLibrary}
                onUpdate={handleRankingUpdate}
                onSelect={(m) => setSelectedMedia(m)}
                allUserTags={allUserTags}
                rankingTagFilter={rankingTagFilter}
                setRankingTagFilter={setRankingTagFilter}
              />
            ) : activeFilter === 'reminders' ? (
              <RemindersList
                items={filteredLibrary}
                onUpdate={handleRankingUpdate}
                onSelect={setSelectedMedia}
              />
            ) : isLibraryLoading ? (
              <div
                className="grid gap-3 sm:gap-5"
                style={{
                  gridTemplateColumns:
                    'repeat(auto-fill, minmax(240px, 1fr))',
                }}
              >
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className="animate-breathe flex items-stretch h-[96px] sm:h-auto sm:flex-col bg-[var(--panel-bg)] border border-[var(--card-border)] rounded-xl overflow-hidden"
                  >
                    <div className="w-[68px] sm:w-full sm:aspect-[2/3] bg-[var(--surface-3)] shrink-0" />
                    <div className="flex-1 p-3 space-y-2">
                      <div className="h-3.5 w-2/3 bg-[var(--surface-3)] rounded-sm" />
                      <div className="h-1.5 w-1/2 bg-[var(--track-bg)] rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredLibrary.length === 0 ? (
              <div className="py-16 text-center text-sm font-semibold text-[var(--text-muted)]">
                {t('aucun-media-trouve-avec-ces-filtres')}
              </div>
            ) : (
              <>
                <div className="media-cards flex flex-col gap-3 sm:hidden">
                  {filteredLibrary.map((item) => (
                    <MediaCardRow
                      key={item.id}
                      item={item}
                      onOpen={setSelectedMedia}
                      onToggleFavorite={handleCardFavorite}
                      onUpdateProgress={handleCardProgress}
                    />
                  ))}
                </div>

                <div className="hidden sm:block">
                  {dashboardViewMode === 'grid' ? (
                    <div
                      className="media-cards grid gap-5"
                      style={{
                        gridTemplateColumns:
                          'repeat(auto-fill, minmax(240px, 1fr))',
                      }}
                    >
                      {filteredLibrary.map((item) => (
                        <MediaCardGrid
                          key={item.id}
                          item={item}
                          onOpen={setSelectedMedia}
                          onToggleFavorite={handleCardFavorite}
                          onUpdateProgress={handleCardProgress}
                        />
                      ))}
                    </div>
                  ) : (
                    <div
                      className="media-cards grid gap-4"
                      style={{
                        gridTemplateColumns:
                          'repeat(auto-fill, minmax(480px, 1fr))',
                      }}
                    >
                      {filteredLibrary.map((item) => (
                        <MediaCardRow
                          key={item.id}
                          item={item}
                          onOpen={setSelectedMedia}
                          onToggleFavorite={handleCardFavorite}
                          onUpdateProgress={handleCardProgress}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};