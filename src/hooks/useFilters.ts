import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LibraryFilterTab, LibraryItem } from '../types/media';
import type { DashboardMode } from '../utils/listPalette';
import { getSavedFilter } from '../utils/getSavedFilter';

export const FILTER_TABS: DashboardMode[] = [
  'reminders',
  'favorites',
  'ranking',
  'watching',
  'planning',
  'completed',
  'on_hold',
];

const VALID_FILTERS: string[] = FILTER_TABS;

function resolveInitialFilter(): DashboardMode {
  const saved = getSavedFilter('akasha_activeFilter', 'watching');
  return VALID_FILTERS.includes(saved) ? (saved as DashboardMode) : 'watching';
}

export type DashboardViewMode = 'grid' | 'list';

function resolveInitialView(): DashboardViewMode {
  const saved = getSavedFilter('akasha_dashboard_view', 'grid');
  return saved === 'list' ? 'list' : 'grid';
}

export function useFilters(userLibrary: LibraryItem[]) {
  const [activeFilter, setActiveFilter] =
    useState<DashboardMode>(resolveInitialFilter);
  const [filterDirection, setFilterDirection] = useState<'left' | 'right'>(
    'right'
  );
  const [formatFilter, setFormatFilter] = useState<string>(() =>
    getSavedFilter('akasha_formatFilter', 'all')
  );
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [rankingTagFilter, setRankingTagFilter] = useState<string>('all');
  const [dashboardViewMode, setDashboardViewModeState] =
    useState<DashboardViewMode>(resolveInitialView);

  const setDashboardViewMode = useCallback((mode: DashboardViewMode) => {
    setDashboardViewModeState(mode);
    try {
      window.localStorage.setItem('akasha_dashboard_view', mode);
    } catch {
      // ignore
    }
  }, []);

  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicatorStyle, setIndicatorStyle] = useState({
    left: 0,
    width: 0,
    color: 'var(--primary)',
  });

  const allUserTags = useMemo(() => {
    const tags = new Set<string>();
    userLibrary.forEach((item) => {
      if (item.tags) item.tags.forEach((tag) => tags.add(tag));
    });
    return Array.from(tags).sort();
  }, [userLibrary]);

  const changeFilter = useCallback(
    (newFilter: DashboardMode) => {
      if (newFilter === activeFilter) return;
      const currIdx = FILTER_TABS.indexOf(activeFilter);
      const newIdx = FILTER_TABS.indexOf(newFilter);
      setFilterDirection(newIdx > currIdx ? 'right' : 'left');
      setActiveFilter(newFilter);
    },
    [activeFilter]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem('akasha_activeFilter', activeFilter);
    } catch {
      // ignore
    }
  }, [activeFilter]);

  useEffect(() => {
    try {
      window.localStorage.setItem('akasha_formatFilter', formatFilter);
    } catch {
      // ignore
    }
  }, [formatFilter]);

  useEffect(() => {
    const activeIdx = FILTER_TABS.indexOf(activeFilter);
    const activeTabElement = tabsRef.current[activeIdx];
    if (!activeTabElement) return;

    let color = 'var(--primary)';
    if (activeFilter === 'favorites') color = '#f43f5e';
    else if (activeFilter === 'planning') color = '#6366f1';
    else if (activeFilter === 'completed') color = '#10b981';
    else if (activeFilter === 'on_hold' || activeFilter === 'reminders') {
      color = '#f59e0b';
    } else if (activeFilter === 'ranking') {
      color = '#d4a017';
    }

    const left = activeTabElement.offsetLeft;
    const width = activeTabElement.offsetWidth;
    setIndicatorStyle((prev) =>
      prev.left === left && prev.width === width && prev.color === color
        ? prev
        : { left, width, color }
    );
  }, [activeFilter]);

  const filteredLibrary = useMemo(() => {
    return userLibrary.filter((item) => {
      const formatMatch =
        formatFilter === 'all' || item.type === formatFilter;
      const tagMatch =
        tagFilter === 'all' ||
        (item.tags ? item.tags.includes(tagFilter) : false);

      if (activeFilter === 'ranking') {
        return typeof item.rating === 'number' && formatMatch && tagMatch;
      }
      if (activeFilter === 'reminders') {
        return item.reminder_day !== null && item.reminder_time !== null;
      }
      if (activeFilter === 'favorites') {
        return item.is_favorite === true && formatMatch && tagMatch;
      }
      return item.status === activeFilter && formatMatch && tagMatch;
    });
  }, [userLibrary, activeFilter, formatFilter, tagFilter]);

  return {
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
    indicatorStyle,
    filteredLibrary,
    dashboardViewMode,
    setDashboardViewMode,
  };
}

export type { LibraryFilterTab };