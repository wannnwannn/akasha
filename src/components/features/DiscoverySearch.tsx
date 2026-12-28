import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  Book,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Film,
  Flame,
  Heart,
  PlayCircle,
  Radio,
  Search,
  Tv,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { DetailItem, LibraryItem, MediaItem } from '../../types/media';
import type { UserData } from '../../types/user';
import { useLang } from '../../contexts/LangContext';
import { useDebounce } from '../../utils/useDebounce';
import { FORMAT_OPTIONS } from '../../constants/options';
import { fetchAniList, fetchAniListManga } from '../../services/anilist';
import { fetchTMDB, fetchTrendingTMDB } from '../../services/tmdb';
import { fetchShikimori } from '../../services/shikimori';
import { fetchHardcover } from '../../services/hardcover';
import { revalidateMediaDetails } from '../../services/revalidate';
import { FadeInImage } from '../ui/FadeInImage';
import { ManualAddForm } from './ManualAddForm';

interface DiscoverySearchProps {
  user: UserData;
  fetchLibrary: () => void | Promise<void>;
  userLibrary: LibraryItem[];
  setSelectedMedia: (m: DetailItem) => void;
  onToggleFavorite: (id: string, currentFav: boolean) => void | Promise<unknown>;
  isScrolled?: boolean;
}

type CardBadgeKind = 'airing' | 'in_production';
type EnrichmentCache = Map<string, Partial<LibraryItem>>;

const SCROLL_EPSILON = 2;
const ENRICH_CONCURRENCY = 8;
const ENRICH_TIMEOUT_MS = 4000;
const RAIL_LIMIT = 20;

const AIRING_STATUSES = new Set([
  'RELEASING',
  'RETURNING_SERIES',
  'AIRING',
  'ONGOING',
  'ON_THE_AIR',
]);

const IN_PRODUCTION_STATUSES = new Set([
  'NOT_YET_RELEASED',
  'IN_PRODUCTION',
  'POST_PRODUCTION',
  'PLANNED',
  'UPCOMING',
  'ANONS',
]);

const FORMAT_INTERLEAVE_ORDER = [
  'tv',
  'movie',
  'manga',
  'webtoon',
  'book',
  'anime',
];

const AIRING_BADGE_STYLE: CSSProperties = {
  backgroundColor: 'var(--status-airing-bg, #2563eb)',
  backgroundImage: 'none',
  color: 'var(--status-airing-fg, #ffffff)',
  borderColor: 'transparent',
};

const IN_PRODUCTION_BADGE_STYLE: CSSProperties = {
  backgroundColor: 'var(--status-production-bg, #dc2626)',
  backgroundImage: 'none',
  color: 'var(--status-production-fg, #ffffff)',
  borderColor: 'transparent',
};

const createEnrichmentCache = (): EnrichmentCache => new Map();

const normalizeStatus = (raw: unknown): string =>
  typeof raw === 'string'
    ? raw.trim().toUpperCase().replace(/[\s-]+/g, '_')
    : '';

const getMediaId = (media: MediaItem | LibraryItem): string =>
  'media_id' in media ? String(media.media_id) : String(media.id);

const getCardBadgeKind = (
  media: MediaItem | LibraryItem
): CardBadgeKind | null => {
  const rawStatus =
    'prod_status' in media ? normalizeStatus(media.prod_status) : '';

  if (rawStatus) {
    if (AIRING_STATUSES.has(rawStatus)) return 'airing';
    if (IN_PRODUCTION_STATUSES.has(rawStatus)) return 'in_production';
    return null;
  }

  return media.isAiring ? 'in_production' : null;
};

const isNaiveTmdbTvStatus = (media: MediaItem): boolean => {
  if (media.source !== 'tmdb' || media.type !== 'tv') return false;
  const normalized = normalizeStatus(media.prod_status);
  return normalized === 'RELEASED' || normalized === 'PLANNED';
};

const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T | null> =>
  new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), ms);
    promise
      .then((value) => {
        window.clearTimeout(timer);
        resolve(value);
      })
      .catch(() => {
        window.clearTimeout(timer);
        resolve(null);
      });
  });

const mapWithConcurrency = async <T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> => {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let cursor = 0;

  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (cursor < items.length) {
        const index = cursor;
        cursor += 1;
        results[index] = await worker(items[index]);
      }
    }
  );

  await Promise.all(runners);
  return results;
};

const fetchCachedDetails = async (
  item: DetailItem,
  lang: 'fr' | 'en',
  cache: EnrichmentCache
): Promise<Partial<LibraryItem> | null> => {
  if (item.source !== 'tmdb' && item.source !== 'anilist') return null;
  const key = `${lang}:${item.source}:${item.type}:${getMediaId(item)}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const fetched = await withTimeout(
    revalidateMediaDetails(item, lang),
    ENRICH_TIMEOUT_MS
  );
  if (!fetched) return null;
  cache.set(key, fetched);
  return fetched;
};

const enrichMediaItem = async (
  item: MediaItem,
  lang: 'fr' | 'en',
  cache: EnrichmentCache
): Promise<MediaItem> => {
  const details = await fetchCachedDetails(item, lang, cache);
  if (!details) return item;

  const nextStatus = details.prod_status || item.prod_status;
  const normalized = normalizeStatus(nextStatus);

  return {
    ...item,
    description: details.description || item.description,
    totalEpisodes: details.total_episodes ?? item.totalEpisodes,
    genres:
      Array.isArray(details.genres) && details.genres.length > 0
        ? details.genres
        : item.genres,
    runtime: details.runtime || item.runtime,
    prod_status: nextStatus,
    creator: details.creator || item.creator,
    isAiring: normalized
      ? AIRING_STATUSES.has(normalized) || IN_PRODUCTION_STATUSES.has(normalized)
      : item.isAiring,
  };
};

const enrichCommunityItem = async (
  item: LibraryItem,
  lang: 'fr' | 'en',
  cache: EnrichmentCache
): Promise<LibraryItem> => {
  if (item.source !== 'tmdb' && item.source !== 'anilist') return item;

  const normalizedCurrent = normalizeStatus(item.prod_status);
  const needsEnrich =
    !normalizedCurrent ||
    (item.source === 'tmdb' &&
      item.type === 'tv' &&
      (normalizedCurrent === 'RELEASED' || normalizedCurrent === 'PLANNED'));

  if (!needsEnrich) return item;

  const details = await fetchCachedDetails(item, lang, cache);
  if (!details) return item;

  const nextStatus = details.prod_status || item.prod_status;
  const normalized = normalizeStatus(nextStatus);

  return {
    ...item,
    description: details.description || item.description,
    total_episodes: details.total_episodes ?? item.total_episodes,
    genres:
      Array.isArray(details.genres) && details.genres.length > 0
        ? details.genres
        : item.genres,
    runtime: details.runtime || item.runtime,
    prod_status: nextStatus,
    creator: details.creator || item.creator,
    isAiring: normalized
      ? AIRING_STATUSES.has(normalized) || IN_PRODUCTION_STATUSES.has(normalized)
      : item.isAiring,
  };
};

const interleaveByType = (
  items: Array<MediaItem | LibraryItem>
): Array<MediaItem | LibraryItem> => {
  const buckets = new Map<string, Array<MediaItem | LibraryItem>>();
  for (const item of items) {
    const key = FORMAT_INTERLEAVE_ORDER.includes(item.type)
      ? item.type
      : 'other';
    const existing = buckets.get(key);
    if (existing) {
      existing.push(item);
    } else {
      buckets.set(key, [item]);
    }
  }

  const orderedKeys = [...FORMAT_INTERLEAVE_ORDER, 'other'].filter((key) =>
    buckets.has(key)
  );
  const merged: Array<MediaItem | LibraryItem> = [];
  let index = 0;
  let added = true;

  while (added) {
    added = false;
    for (const key of orderedKeys) {
      const bucket = buckets.get(key);
      if (bucket && index < bucket.length) {
        merged.push(bucket[index]);
        added = true;
      }
    }
    index += 1;
  }

  return merged;
};

const mergeFeedByBadgeKind = (
  kind: CardBadgeKind,
  sources: Array<Array<MediaItem | LibraryItem>>
): Array<MediaItem | LibraryItem> => {
  const map = new Map<string, MediaItem | LibraryItem>();

  for (const list of sources) {
    for (const item of list) {
      if (getCardBadgeKind(item) !== kind) continue;
      const key = `${item.source}-${getMediaId(item)}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, item);
        continue;
      }

      const existingHasStatus =
        'prod_status' in existing && Boolean(normalizeStatus(existing.prod_status));
      const itemHasStatus =
        'prod_status' in item && Boolean(normalizeStatus(item.prod_status));

      if (!existingHasStatus && itemHasStatus) {
        map.set(key, item);
      }
    }
  }

  return interleaveByType(Array.from(map.values()));
};

const FormatMetaIcon = ({ type }: { type: string }) => {
  if (type === 'tv') {
    return <Tv size={12} className="text-[var(--format-tv)] shrink-0" />;
  }
  if (type === 'movie') {
    return <Film size={12} className="text-[var(--format-movie)] shrink-0" />;
  }
  if (type === 'anime') {
    return (
      <PlayCircle size={12} className="text-[var(--format-anime)] shrink-0" />
    );
  }
  if (type === 'book') {
    return <Book size={12} className="text-[var(--format-book)] shrink-0" />;
  }
  if (type === 'manga' || type === 'webtoon') {
    return (
      <BookOpen size={12} className="text-[var(--format-manga)] shrink-0" />
    );
  }
  return (
    <BookOpen size={12} className="text-[var(--format-default)] shrink-0" />
  );
};

interface DiscoveryRailProps {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  resetKey?: string;
}

const DiscoveryRail = ({
  title,
  icon,
  children,
  resetKey,
}: DiscoveryRailProps) => {
  const { t } = useLang();
  const railRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanLeft(el.scrollLeft > SCROLL_EPSILON);
    setCanRight(
      maxScroll > SCROLL_EPSILON &&
        el.scrollLeft < maxScroll - SCROLL_EPSILON
    );
  }, []);

  useEffect(() => {
    updateArrows();

    const el = railRef.current;
    if (!el) return;

    el.addEventListener('scroll', updateArrows, { passive: true });
    el.addEventListener('load', updateArrows, true);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateArrows());
      ro.observe(el);
    }

    const onResize = () => updateArrows();
    window.addEventListener('resize', onResize);

    const raf = window.requestAnimationFrame(updateArrows);
    const timeout = window.setTimeout(updateArrows, 280);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timeout);
      el.removeEventListener('scroll', updateArrows);
      el.removeEventListener('load', updateArrows, true);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [updateArrows, resetKey]);

  const scrollByDir = (dir: 'left' | 'right') => {
    const el = railRef.current;
    if (!el) return;
    const amount = Math.max(el.clientWidth * 0.8, 240);
    el.scrollBy({
      left: dir === 'left' ? -amount : amount,
      behavior: 'smooth',
    });
  };

  return (
    <section className="mb-7 akasha-rail-wrap">
      <h2 className="text-sm font-extrabold text-[var(--text-main)] mb-3 tracking-tight flex items-center gap-2">
        {icon}
        <span>{title}</span>
      </h2>

      <div className="relative group/rail">
        <div ref={railRef} className="akasha-rail gap-3 sm:gap-5 pb-1">
          {children}
        </div>

        <div
          aria-hidden="true"
          className="akasha-edge-fade akasha-edge-fade-left"
          style={{ opacity: canLeft ? 1 : 0 }}
        />
        <div
          aria-hidden="true"
          className="akasha-edge-fade akasha-edge-fade-right"
          style={{ opacity: canRight ? 1 : 0 }}
        />

        <button
          type="button"
          onClick={() => scrollByDir('left')}
          aria-label={t('scroll_left')}
          disabled={!canLeft}
          style={{ top: 'calc(var(--rail-card-w) * 0.75)' }}
          className={`hidden md:flex akasha-rail-arrow-left items-center justify-center absolute -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[var(--panel-bg)]/85 backdrop-blur-md border border-[var(--border-color)] text-[var(--text-main)] shadow-[0_4px_12px_var(--shadow-color)] transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 active:scale-95 ${
            canLeft ? 'opacity-70' : 'opacity-0 pointer-events-none'
          }`}
        >
          <ChevronLeft size={18} />
        </button>

        <button
          type="button"
          onClick={() => scrollByDir('right')}
          aria-label={t('scroll_right')}
          disabled={!canRight}
          style={{ top: 'calc(var(--rail-card-w) * 0.75)' }}
          className={`hidden md:flex akasha-rail-arrow-right items-center justify-center absolute -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[var(--panel-bg)]/85 backdrop-blur-md border border-[var(--border-color)] text-[var(--text-main)] shadow-[0_4px_12px_var(--shadow-color)] transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 active:scale-95 ${
            canRight ? 'opacity-70' : 'opacity-0 pointer-events-none'
          }`}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  );
};

export const DiscoverySearch = ({
  user,
  fetchLibrary,
  userLibrary,
  setSelectedMedia,
  onToggleFavorite,
  isScrolled = false,
}: DiscoverySearchProps) => {
  const { lang, t } = useLang();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 400);
  const [results, setResults] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const [showNSFW, setShowNSFW] = useState<boolean>(false);

  const [isFormatMenuOpen, setIsFormatMenuOpen] = useState(false);
  const formatMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [enrichmentCache] = useState(createEnrichmentCache);

  const [trending, setTrending] = useState<MediaItem[]>([]);
  const [airingFeed, setAiringFeed] = useState<MediaItem[]>([]);
  const [upcomingFeed, setUpcomingFeed] = useState<MediaItem[]>([]);
  const [community, setCommunity] = useState<LibraryItem[]>([]);
  const [loadingFeeds, setLoadingFeeds] = useState(true);

  const hasQuery = query.trim().length > 0;
  const stickyOpaque = isScrolled;

  const handleClearSearch = () => {
    setQuery('');
    searchInputRef.current?.focus();
  };

  useEffect(() => {
    if (!isFormatMenuOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        formatMenuRef.current &&
        !formatMenuRef.current.contains(e.target as Node)
      ) {
        setIsFormatMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFormatMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFormatMenuOpen]);

  useEffect(() => {
    if (debouncedQuery) return;
    let cancelled = false;

    const loadFeeds = async () => {
      setLoadingFeeds(true);
      try {
        const [trendingRes, airingRes, upcomingRes, communityRes] =
          await Promise.allSettled([
            fetchTrendingTMDB(lang),
            fetchAniList('', 'airing'),
            fetchAniList('', 'upcoming'),
            supabase
              .from('user_media')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(15),
          ]);

        if (cancelled) return;

        const rawTrending =
          trendingRes.status === 'fulfilled' ? trendingRes.value : [];
        const rawAiring =
          airingRes.status === 'fulfilled' ? airingRes.value : [];
        const rawUpcoming =
          upcomingRes.status === 'fulfilled' ? upcomingRes.value : [];

        let uniqueCommunity: LibraryItem[] = [];
        if (communityRes.status === 'fulfilled') {
          const { data, error } = communityRes.value;
          if (error) console.error(error.message);
          if (data) {
            const list = data as LibraryItem[];
            uniqueCommunity = list.filter(
              (v, i, a) =>
                a.findIndex(
                  (x) => x.media_id === v.media_id && x.source === v.source
                ) === i
            );
          }
        }

        const enrichedTrending = await mapWithConcurrency(
          rawTrending,
          ENRICH_CONCURRENCY,
          (item) => enrichMediaItem(item, lang, enrichmentCache)
        );
        if (cancelled) return;

        const enrichedCommunity = await mapWithConcurrency(
          uniqueCommunity,
          ENRICH_CONCURRENCY,
          (item) => enrichCommunityItem(item, lang, enrichmentCache)
        );
        if (cancelled) return;

        setTrending(enrichedTrending);
        setAiringFeed(rawAiring);
        setUpcomingFeed(rawUpcoming);
        setCommunity(enrichedCommunity);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoadingFeeds(false);
      }
    };

    void loadFeeds();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, lang, enrichmentCache]);

  useEffect(() => {
    if (!debouncedQuery) {
      setResults([]);
      setLoading(false);
      return;
    }

    let isCancelled = false;
    setLoading(true);

    const localQ = debouncedQuery.toLowerCase();
    const localResults: MediaItem[] = userLibrary
      .filter((item) => {
        if (filter !== 'all' && item.type !== filter) return false;
        return (
          item.title.toLowerCase().includes(localQ) ||
          (item.description
            ? item.description.toLowerCase().includes(localQ)
            : false)
        );
      })
      .map((item) => ({
        id: item.media_id,
        source: item.source as MediaItem['source'],
        title: item.title,
        cover: item.cover_url,
        type: item.type as MediaItem['type'],
        year: item.year || 'N/A',
        description: item.description || '',
        totalEpisodes: item.total_episodes,
        isAiring: item.isAiring,
        prod_status: item.prod_status ?? undefined,
        isAdult: item.isAdult,
      }));

    setResults(localResults);

    const pushResults = (newItems: MediaItem[]) => {
      if (isCancelled || !newItems || newItems.length === 0) return;
      setResults((prev) => {
        const map = new Map<string, MediaItem>();
        const validNewItems = newItems.filter(
          (i) => filter === 'all' || i.type === filter
        );
        [...prev, ...validNewItems].forEach((item) => {
          const key = `${item.source}-${item.id}`;
          const existing = map.get(key);
          const existingNormalized = existing
            ? normalizeStatus(existing.prod_status)
            : '';
          const shouldKeepExistingStatus =
            Boolean(existingNormalized) &&
            (!normalizeStatus(item.prod_status) ||
              (isNaiveTmdbTvStatus(item) &&
                existingNormalized !== 'RELEASED' &&
                existingNormalized !== 'PLANNED'));

          map.set(
            key,
            shouldKeepExistingStatus && existing
              ? { ...item, prod_status: existing.prod_status }
              : item
          );
        });
        return Array.from(map.values()).sort(
          (a, b) => (Number(b.year) || 0) - (Number(a.year) || 0)
        );
      });
    };

    const promises: Promise<void>[] = [];
    if (filter === 'all' || filter === 'movie' || filter === 'tv') {
      promises.push(
        fetchTMDB(debouncedQuery, lang).then(pushResults).catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'anime') {
      promises.push(
        fetchAniList(debouncedQuery).then(pushResults).catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'manga') {
      promises.push(
        fetchAniListManga(debouncedQuery).then(pushResults).catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'webtoon') {
      promises.push(
        fetchShikimori(debouncedQuery).then(pushResults).catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'book') {
      promises.push(
        fetchHardcover(debouncedQuery).then(pushResults).catch(() => {})
      );
    }

    void Promise.allSettled(promises).finally(() => {
      if (!isCancelled) setLoading(false);
    });

    return () => {
      isCancelled = true;
    };
  }, [debouncedQuery, filter, userLibrary, lang]);

  const filteredResults = useMemo(
    () => results.filter((item) => filter === 'all' || item.type === filter),
    [results, filter]
  );

  const airingItems = useMemo(
    () =>
      mergeFeedByBadgeKind('airing', [
        trending,
        airingFeed,
        community,
        userLibrary,
      ]).slice(0, RAIL_LIMIT),
    [trending, airingFeed, community, userLibrary]
  );

  const upcomingItems = useMemo(
    () =>
      mergeFeedByBadgeKind('in_production', [
        trending,
        upcomingFeed,
        community,
        userLibrary,
      ]).slice(0, RAIL_LIMIT),
    [trending, upcomingFeed, community, userLibrary]
  );

  const trendingItems = trending.slice(0, 14);
  const communityItems = community.slice(0, 14);

  const currentFilterLabel = (() => {
    const opt = FORMAT_OPTIONS.find((o) => o.value === filter);
    if (!opt) return t('type_all');
    return opt.label ?? (opt.labelKey ? t(opt.labelKey) : opt.value);
  })();

  const formatLabelFor = (type: string): string => {
    switch (type) {
      case 'movie':
        return t('type_movie');
      case 'tv':
        return t('type_tv');
      case 'anime':
        return t('type_anime');
      case 'manga':
        return t('type_manga');
      case 'webtoon':
        return t('type_webtoon');
      case 'book':
        return t('type_book');
      case 'youtube':
        return t('type_youtube');
      default:
        return type;
    }
  };

  const formatTextClassFor = (type: string): string => {
    if (type === 'tv') return 'text-[var(--format-tv)]';
    if (type === 'movie') return 'text-[var(--format-movie)]';
    if (type === 'anime') return 'text-[var(--format-anime)]';
    if (type === 'book') return 'text-[var(--format-book)]';
    if (type === 'manga' || type === 'webtoon') {
      return 'text-[var(--format-manga)]';
    }
    return 'text-[var(--format-default)]';
  };

  const renderMediaCard = (
    media: MediaItem | LibraryItem,
    variant: 'rail' | 'grid'
  ) => {
    const mediaId = getMediaId(media);
    const mediaKey = `${media.source}-${mediaId}`;
    const cover = 'cover' in media ? media.cover : media.cover_url;
    const isExplicit =
      ('isAdult' in media && media.isAdult) || media.source === 'shikimori';
    const needsBlur = !showNSFW && isExplicit;
    const badgeKind = getCardBadgeKind(media);
    const tracked =
      variant === 'grid'
        ? userLibrary.find(
            (item) =>
              item.media_id === mediaId && item.source === media.source
          )
        : undefined;

    return (
      <div
        key={mediaKey}
        onClick={() => setSelectedMedia(media)}
        className={`${
          variant === 'rail' ? 'akasha-rail-card' : 'w-full'
        } cursor-pointer group active:scale-[0.97] transition-transform duration-150 h-full`}
      >
        <div className="rounded-xl overflow-hidden bg-[var(--card-bg)] border border-[var(--border-subtle)] group-hover:border-[var(--border-strong)] transition-colors h-full flex flex-col">
          <div className="relative w-full aspect-[2/3] overflow-hidden rounded-b-none bg-[var(--surface-3)] shrink-0">
            {cover ? (
              <FadeInImage
                src={String(cover)}
                alt={String(media.title)}
                className={`w-full h-full object-cover ${
                  needsBlur ? 'blur-xl scale-110 opacity-50' : ''
                }`}
              />
            ) : (
              <BookOpen
                className="text-[var(--text-faint)] m-auto h-full"
                size={28}
              />
            )}

            {needsBlur && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <EyeOff size={18} className="text-[var(--primary-contrast)]" />
              </div>
            )}

            {badgeKind && (
              <span
                className="status-tab"
                style={
                  badgeKind === 'airing'
                    ? AIRING_BADGE_STYLE
                    : IN_PRODUCTION_BADGE_STYLE
                }
              >
                {badgeKind === 'airing'
                  ? t('prod_releasing')
                  : t('prod_production')}
              </span>
            )}

            {tracked && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void onToggleFavorite(tracked.id, !!tracked.is_favorite);
                }}
                className="absolute top-1.5 right-1.5 p-1 bg-[var(--panel-bg)]/80 rounded-full text-[var(--text-main)] border border-[var(--border-color)]"
              >
                <Heart
                  size={12}
                  className={
                    tracked.is_favorite
                      ? 'fill-[var(--primary)] text-[var(--primary)]'
                      : ''
                  }
                />
              </button>
            )}
          </div>

          <div className="px-3 pt-2.5 pb-3 flex flex-col flex-1 justify-between">
            <div>
              <h3 className="card-title-fade font-bold text-[13px] text-[var(--text-main)] leading-tight">
                {String(media.title)}
              </h3>

              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] truncate min-w-0">
                  <FormatMetaIcon type={String(media.type)} />
                  <span
                    className={`truncate font-semibold ${formatTextClassFor(
                      String(media.type)
                    )}`}
                  >
                    {formatLabelFor(String(media.type))}
                  </span>
                  <span className="text-[var(--text-muted)] truncate">
                    · {String(media.year || 'N/A')}
                  </span>
                </div>

                {tracked && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-[var(--primary-text)] font-bold shrink-0">
                    <Check size={10} /> {t('suivi')}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative w-full animate-in fade-in duration-300">
      <div
        className={`sticky top-0 md:top-[var(--navbar-height)] z-30 w-full transition-[background-color,border-color,box-shadow,padding] duration-200 ${
          stickyOpaque
            ? 'backdrop-blur-md border-b border-[var(--border-color)] shadow-sm py-3'
            : 'border-b border-transparent pb-4 pt-[calc(0.875rem+env(safe-area-inset-top))] md:pt-4'
        }`}
        style={{
          backgroundColor: stickyOpaque
            ? 'color-mix(in srgb, var(--bg-base) 95%, transparent)'
            : 'transparent',
        }}
      >
        <div className="akasha-container">
          <div className="flex flex-col md:flex-row md:items-center gap-3 w-full">
            <div className="flex items-center gap-2.5 flex-1 min-w-0 bg-transparent border-0 border-b border-[var(--border-color)] rounded-none h-12 px-0 focus-within:border-[var(--primary)] md:bg-[var(--panel-bg)]/80 md:border md:border-[var(--border-color)] md:rounded-xl md:h-11 md:px-3.5 md:focus-within:border-[var(--primary)] transition-colors">
              <Search size={18} className="text-[var(--text-main)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('find_your_next_watch')}
                aria-label={t('find_your_next_watch')}
                className="w-full bg-transparent text-base sm:text-lg font-black text-[var(--text-main)] placeholder:text-[var(--text-muted)] outline-none border-0 p-0"
              />
              {hasQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label={t('clear_search')}
                  className="shrink-0 w-7 h-7 flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--surface-2)] transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto md:shrink-0">
              <div
                className="relative flex-1 md:flex-none md:w-[220px]"
                ref={formatMenuRef}
              >
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={isFormatMenuOpen}
                  aria-controls="discovery-format-listbox"
                  aria-label={t('format_filter')}
                  onClick={() => setIsFormatMenuOpen((v) => !v)}
                  className="w-full h-11 flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--panel-bg)]/80 focus:border-[var(--primary)] px-3.5 text-xs font-bold text-[var(--text-main)] transition-colors active:scale-[0.99]"
                >
                  <span className="truncate">{currentFilterLabel}</span>
                  <ChevronRight
                    size={14}
                    className={`text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${
                      isFormatMenuOpen ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {isFormatMenuOpen && (
                  <ul
                    id="discovery-format-listbox"
                    role="listbox"
                    aria-label={t('format_filter')}
                    className="absolute z-30 left-0 right-0 top-full mt-1.5 bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-xl shadow-[0_8px_24px_var(--shadow-color)] py-1 max-h-64 overflow-y-auto custom-scrollbar"
                  >
                    {FORMAT_OPTIONS.map((opt) => {
                      const label =
                        opt.label ??
                        (opt.labelKey ? t(opt.labelKey) : opt.value);
                      const isSelected = filter === opt.value;
                      return (
                        <li
                          key={opt.value}
                          role="option"
                          aria-selected={isSelected}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setFilter(opt.value);
                              setIsFormatMenuOpen(false);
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

              <button
                type="button"
                onClick={() => setShowNSFW((v) => !v)}
                className="w-11 h-11 shrink-0 flex items-center justify-center text-[var(--text-main)] rounded-xl border border-[var(--border-color)] bg-[var(--panel-bg)]/80 focus:border-[var(--primary)] transition-colors active:scale-95"
                title={t('afficher-le-contenu-pour-adultes')}
                aria-pressed={showNSFW}
              >
                {showNSFW ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="akasha-container pt-4 pb-4 space-y-4 bg-transparent">
        {!debouncedQuery && loadingFeeds && (
          <div className="space-y-6 pt-2">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="akasha-rail-wrap">
                <div className="h-4 w-32 bg-[var(--surface-2)] rounded-sm mb-3 animate-breathe" />
                <div className="flex gap-3 sm:gap-5 overflow-hidden">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="akasha-rail-card rounded-xl overflow-hidden bg-[var(--card-bg)] border border-[var(--border-subtle)]"
                    >
                      <div className="aspect-[2/3] w-full bg-[var(--surface-3)]" />
                      <div className="px-3 pt-2.5 pb-3 space-y-2">
                        <div className="h-3 bg-[var(--surface-2)] rounded-sm w-3/4" />
                        <div className="h-2.5 bg-[var(--surface-3)] rounded-sm w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!debouncedQuery && !loadingFeeds && (
          <div className="pt-1">
            {trendingItems.length > 0 && (
              <DiscoveryRail
                title={t('tendances-actuelles')}
                icon={
                  <Flame
                    size={15}
                    className="text-[var(--text-main)] fill-[var(--text-main)] shrink-0"
                  />
                }
                resetKey={`trending-${filter}-${trendingItems.length}`}
              >
                {trendingItems.map((m) => renderMediaCard(m, 'rail'))}
              </DiscoveryRail>
            )}

            {airingItems.length > 0 && (
              <DiscoveryRail
                title={t('prod_releasing')}
                icon={
                  <Radio
                    size={15}
                    className="text-[var(--text-main)] shrink-0"
                  />
                }
                resetKey={`airing-${filter}-${airingItems.length}`}
              >
                {airingItems.map((m) => renderMediaCard(m, 'rail'))}
              </DiscoveryRail>
            )}

            {upcomingItems.length > 0 && (
              <DiscoveryRail
                title={t('prochaines-sorties')}
                icon={
                  <Calendar
                    size={15}
                    className="text-[var(--text-main)] shrink-0"
                  />
                }
                resetKey={`upcoming-${filter}-${upcomingItems.length}`}
              >
                {upcomingItems.map((m) => renderMediaCard(m, 'rail'))}
              </DiscoveryRail>
            )}

            {communityItems.length > 0 && (
              <DiscoveryRail
                title={t('decouvertes-communautaires')}
                icon={
                  <Users
                    size={15}
                    className="text-[var(--text-main)] shrink-0"
                  />
                }
                resetKey={`community-${filter}-${communityItems.length}`}
              >
                {communityItems.map((m) => renderMediaCard(m, 'rail'))}
              </DiscoveryRail>
            )}

            <ManualAddForm
              user={user}
              fetchLibrary={fetchLibrary}
              userLibrary={userLibrary}
            />
          </div>
        )}

        {debouncedQuery && loading && filteredResults.length === 0 && (
          <div className="akasha-results-grid pt-2 bg-transparent">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl overflow-hidden bg-[var(--card-bg)] border border-[var(--border-subtle)] animate-breathe"
              >
                <div className="aspect-[2/3] w-full bg-[var(--surface-3)]" />
                <div className="px-3 pt-2.5 pb-3 space-y-2">
                  <div className="h-3 bg-[var(--surface-2)] rounded-sm w-3/4" />
                  <div className="h-2.5 bg-[var(--surface-3)] rounded-sm w-1/2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {debouncedQuery && filteredResults.length > 0 && (
          <div className="akasha-results-grid pt-2 bg-transparent">
            {filteredResults.map((media) => renderMediaCard(media, 'grid'))}
          </div>
        )}

        {debouncedQuery && filteredResults.length === 0 && !loading && (
          <div className="pt-2">
            <ManualAddForm
              user={user}
              fetchLibrary={fetchLibrary}
              userLibrary={userLibrary}
            />
          </div>
        )}
      </div>
    </div>
  );
};