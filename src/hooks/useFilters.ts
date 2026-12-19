import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LibraryFilterTab,
  LibraryItem,
} from '../types/media';
import { getSavedFilter } from '../utils/getSavedFilter';

export const FILTER_TABS: LibraryFilterTab[] = [
  'favorites',
  'watching',
  'planning',
  'completed',
  'on_hold',
  'reminders',
];

const VALID_FILTERS: LibraryFilterTab[] = FILTER_TABS;

function resolveInitialFilter(): LibraryFilterTab {
  const saved = getSavedFilter('akasha_activeFilter', 'watching');
  return (VALID_FILTERS as string[]).includes(saved)
    ? (saved as LibraryFilterTab)
    : 'watching';
}

export function useFilters(userLibrary: LibraryItem[]) {
  const [activeFilter, setActiveFilter] =
    useState<LibraryFilterTab>(resolveInitialFilter);
  const [filterDirection, setFilterDirection] = useState<'left' | 'right'>(
    'right'
  );
  const [formatFilter, setFormatFilter] = useState<string>(() =>
    getSavedFilter('akasha_formatFilter', 'all')
  );
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [rankingTagFilter, setRankingTagFilter] = useState<string>('all');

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
    (newFilter: LibraryFilterTab) => {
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
    }

    setIndicatorStyle({
      left: activeTabElement.offsetLeft,
      width: activeTabElement.offsetWidth,
      color,
    });
  }, [activeFilter, userLibrary]);

  useEffect(() => {
    const handleResize = () => {
      const activeIdx = FILTER_TABS.indexOf(activeFilter);
      const activeTabElement = tabsRef.current[activeIdx];
      if (!activeTabElement) return;
      setIndicatorStyle((prev) => ({
        ...prev,
        left: activeTabElement.offsetLeft,
        width: activeTabElement.offsetWidth,
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [activeFilter]);

  const filteredLibrary = useMemo(() => {
    return userLibrary.filter((item) => {
      if (activeFilter === 'reminders') {
        return item.reminder_day !== null && item.reminder_time !== null;
      }
      const formatMatch =
        formatFilter === 'all' || item.type === formatFilter;
      const tagMatch =
        tagFilter === 'all' ||
        (item.tags ? item.tags.includes(tagFilter) : false);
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
  };
}