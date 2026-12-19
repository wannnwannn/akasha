import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Heart,
  Search,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { DetailItem, LibraryItem, MediaItem } from '../../types/media';
import type { UserData } from '../../types/user';
import { useLang } from '../../contexts/LangContext';
import { useDebounce } from '../../utils/useDebounce';
import { FORMAT_OPTIONS } from '../../constants/options';
import {
  fetchAniList,
  fetchAniListManga,
} from '../../services/anilist';
import { fetchTMDB, fetchTrendingTMDB } from '../../services/tmdb';
import { fetchShikimori } from '../../services/shikimori';
import { fetchHardcover } from '../../services/hardcover';
import { Input } from '../ui/Input';
import { CustomSelect } from '../ui/CustomSelect';
import { TypeBadge } from '../ui/TypeBadge';
import { FadeInImage } from '../ui/FadeInImage';
import { ManualAddForm } from './ManualAddForm';

interface DiscoverySearchProps {
  user: UserData;
  fetchLibrary: () => void | Promise<void>;
  userLibrary: LibraryItem[];
  setSelectedMedia: (m: DetailItem) => void;
  onToggleFavorite: (id: string, currentFav: boolean) => void | Promise<unknown>;
}

const getMediaId = (media: MediaItem | LibraryItem): string =>
  'media_id' in media ? String(media.media_id) : String(media.id);

export const DiscoverySearch = ({
  user,
  fetchLibrary,
  userLibrary,
  setSelectedMedia,
  onToggleFavorite,
}: DiscoverySearchProps) => {
  const { lang, t } = useLang();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 400);
  const [results, setResults] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const [localShowNSFW, setLocalShowNSFW] = useState<boolean>(false);

  const [trending, setTrending] = useState<MediaItem[]>([]);
  const [upcoming, setUpcoming] = useState<MediaItem[]>([]);
  const [community, setCommunity] = useState<LibraryItem[]>([]);
  const [loadingFeeds, setLoadingFeeds] = useState(true);

  useEffect(() => {
    if (debouncedQuery) return;

    let cancelled = false;

    const loadFeeds = async () => {
      setLoadingFeeds(true);
      try {
        const [tmdbs, upcs] = await Promise.all([
          fetchTrendingTMDB(lang),
          fetchAniList('', true),
        ]);

        if (cancelled) return;
        setTrending(tmdbs);
        setUpcoming(upcs);

        const { data, error } = await supabase
          .from('user_media')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(15);

        if (error) console.error(error.message);
        if (data && !cancelled) {
          const list = data as LibraryItem[];
          const unique = list.filter(
            (v, i, a) =>
              a.findIndex(
                (x) => x.media_id === v.media_id && x.source === v.source
              ) === i
          );
          setCommunity(unique);
        }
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
  }, [debouncedQuery, lang]);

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
          map.set(`${item.source}-${item.id}`, item);
        });

        return Array.from(map.values()).sort(
          (a, b) => (Number(b.year) || 0) - (Number(a.year) || 0)
        );
      });
    };

    const promises: Promise<void>[] = [];

    if (filter === 'all' || filter === 'movie' || filter === 'tv') {
      promises.push(
        fetchTMDB(debouncedQuery, lang)
          .then(pushResults)
          .catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'anime') {
      promises.push(
        fetchAniList(debouncedQuery)
          .then(pushResults)
          .catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'manga') {
      promises.push(
        fetchAniListManga(debouncedQuery)
          .then(pushResults)
          .catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'webtoon') {
      promises.push(
        fetchShikimori(debouncedQuery)
          .then(pushResults)
          .catch(() => {})
      );
    }
    if (filter === 'all' || filter === 'book') {
      promises.push(
        fetchHardcover(debouncedQuery)
          .then(pushResults)
          .catch(() => {})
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

  const renderCarousel = (
    title: string,
    items: (MediaItem | LibraryItem)[]
  ) => {
    if (items.length === 0) return null;

    const carouselId = `carousel-${title.replace(/[^a-zA-Z0-9]/g, '-')}`;

    return (
      <div className="mb-10">
        <h2 className="text-xl font-black text-[var(--text-main)] mb-5 flex items-center gap-2">
          {title}
          <ChevronRight size={20} className="text-[var(--primary)]" />
        </h2>

        <div className="relative group">
          <div className="absolute left-0 top-0 bottom-6 w-24 sm:w-32 bg-gradient-to-r from-[var(--bg-base)] to-transparent z-20 flex items-center justify-start px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none hidden sm:flex">
            <button
              type="button"
              onClick={() => {
                const c = document.getElementById(carouselId);
                if (c) {
                  c.scrollBy({
                    left: -c.clientWidth * 0.8,
                    behavior: 'smooth',
                  });
                }
              }}
              className="pointer-events-auto w-10 h-10 flex items-center justify-center bg-[var(--panel-bg)]/80 hover:bg-[var(--primary)] text-[var(--text-main)] hover:text-white rounded-full backdrop-blur-md border border-[var(--border-color)] shadow-lg transition-all translate-x-2 group-hover:translate-x-0"
            >
              <ChevronLeft size={24} />
            </button>
          </div>

          <div
            id={carouselId}
            className="flex gap-4 overflow-x-auto pb-6 custom-scrollbar snap-x snap-mandatory scroll-smooth"
          >
            {items.map((media) => {
              const mediaId = getMediaId(media);
              const mediaKey = `${media.source}-${mediaId}`;
              const cover =
                'cover' in media ? media.cover : media.cover_url;
              const isExplicit =
                ('isAdult' in media && media.isAdult) ||
                media.source === 'shikimori';
              const needsBlur = !localShowNSFW && isExplicit;
              const tracked = userLibrary.find(
                (item) =>
                  item.media_id === mediaId && item.source === media.source
              );

              return (
                <div
                  key={mediaKey}
                  onClick={() => setSelectedMedia(media)}
                  className="snap-start shrink-0 w-36 sm:w-44 group/card cursor-pointer flex flex-col bg-[var(--panel-bg)] rounded-2xl overflow-hidden border border-[var(--border-color)] hover:border-[var(--primary)] transition-all shadow-lg"
                >
                  <div className="aspect-[2/3] w-full bg-[var(--bg-base)] relative overflow-hidden">
                    {cover ? (
                      <FadeInImage
                        src={String(cover)}
                        alt={String(media.title)}
                        className={`absolute inset-0 w-full h-full object-cover ${
                          needsBlur
                            ? 'blur-2xl scale-125 opacity-40'
                            : 'group-hover/card:scale-105'
                        }`}
                      />
                    ) : (
                      <BookOpen
                        className="text-[var(--text-muted)] m-auto h-full"
                        size={40}
                      />
                    )}

                    <div className="absolute top-2 left-2">
                      <TypeBadge type={String(media.type)} />
                    </div>

                    {tracked && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onToggleFavorite(
                            tracked.id,
                            !!tracked.is_favorite
                          );
                        }}
                        className="absolute top-2 right-2 z-20 p-2 bg-black/40 hover:bg-black/60 backdrop-blur-md rounded-full text-white transition-all border border-white/10"
                      >
                        <Heart
                          size={16}
                          className={
                            tracked.is_favorite
                              ? 'fill-rose-500 text-rose-500'
                              : 'text-white'
                          }
                        />
                      </button>
                    )}

                    {media.isAiring && (
                      <span className="absolute bottom-2 left-2 text-[10px] bg-red-500 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                        {t('en-prod')}
                      </span>
                    )}

                    {needsBlur && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="bg-[var(--panel-bg)]/80 backdrop-blur-md p-3 rounded-full border border-[var(--border-color)]">
                          <EyeOff
                            size={24}
                            className="text-[var(--text-main)]"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5">
                    <h3 className="font-bold text-[var(--text-main)] text-sm line-clamp-1">
                      {String(media.title)}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] font-medium mt-1">
                      {String(media.year || 'N/A')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="absolute right-0 top-0 bottom-6 w-24 sm:w-32 bg-gradient-to-l from-[var(--bg-base)] to-transparent z-20 flex items-center justify-end px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none hidden sm:flex">
            <button
              type="button"
              onClick={() => {
                const c = document.getElementById(carouselId);
                if (c) {
                  c.scrollBy({
                    left: c.clientWidth * 0.8,
                    behavior: 'smooth',
                  });
                }
              }}
              className="pointer-events-auto w-10 h-10 flex items-center justify-center bg-[var(--panel-bg)]/80 hover:bg-[var(--primary)] text-[var(--text-main)] hover:text-white rounded-full backdrop-blur-md border border-[var(--border-color)] shadow-lg transition-all translate-x-2 group-hover:translate-x-0"
            >
              <ChevronRight size={24} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="sticky top-0 sm:top-24 z-10 bg-[var(--bg-base)]/90 backdrop-blur-xl pb-4 pt-4 flex flex-col sm:flex-row gap-3 border-b border-[var(--border-color)] -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex-grow">
          <Input
            icon={Search}
            placeholder={t('search_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        <div className="flex gap-3">
          <div className="shrink-0 flex-1 sm:w-48">
            <CustomSelect
              value={filter}
              onChange={setFilter}
              options={FORMAT_OPTIONS}
              className="bg-[var(--panel-bg)] border border-[var(--border-color)] hover:border-[var(--primary)]"
            />
          </div>

          <div
            onClick={() => setLocalShowNSFW((v) => !v)}
            className="flex items-center justify-center gap-3 shrink-0 bg-[var(--panel-bg)] border border-[var(--border-color)] px-4 rounded-xl cursor-pointer hover:bg-[var(--bg-base)] transition-colors"
            title={t('afficher-le-contenu-pour-adultes')}
          >
            <EyeOff
              size={20}
              className={
                localShowNSFW
                  ? 'text-rose-500'
                  : 'text-[var(--text-muted)]'
              }
            />
            <div
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                localShowNSFW ? 'bg-rose-500' : 'bg-[var(--text-muted)]'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  localShowNSFW ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {debouncedQuery && loading && filteredResults.length === 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 pt-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="animate-breathe flex flex-col bg-[var(--panel-bg)] rounded-2xl overflow-hidden border border-[var(--border-color)] shadow-lg"
            >
              <div className="aspect-[2/3] w-full bg-[var(--border-color)]/30" />
              <div className="p-3.5 flex flex-col gap-3">
                <div className="h-4 bg-[var(--border-color)]/30 rounded w-3/4" />
                <div className="h-3 bg-[var(--border-color)]/30 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!debouncedQuery && loadingFeeds && (
        <div className="animate-in fade-in pt-4 space-y-10 overflow-hidden">
          {[1, 2, 3].map((carousel) => (
            <div key={carousel}>
              <div className="h-6 bg-[var(--border-color)]/30 rounded w-48 mb-5 animate-breathe" />
              <div className="flex gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="shrink-0 w-36 sm:w-44 animate-breathe flex flex-col bg-[var(--panel-bg)] rounded-2xl overflow-hidden border border-[var(--border-color)] shadow-lg"
                  >
                    <div className="aspect-[2/3] w-full bg-[var(--border-color)]/30" />
                    <div className="p-3.5 flex-col gap-3">
                      <div className="h-4 bg-[var(--border-color)]/30 rounded w-3/4" />
                      <div className="h-3 bg-[var(--border-color)]/30 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!debouncedQuery && !loadingFeeds && (
        <div className="animate-in fade-in pt-4">
          {renderCarousel(t('tendances-actuelles'), trending)}
          {renderCarousel(t('prochaines-sorties'), upcoming)}
          {community.length > 0 &&
            renderCarousel(t('decouvertes-communautaires'), community)}
          <ManualAddForm
            user={user}
            fetchLibrary={fetchLibrary}
            userLibrary={userLibrary}
          />
        </div>
      )}

      {debouncedQuery && filteredResults.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 pt-4">
          {filteredResults.map((media) => {
            const tracked = userLibrary.find(
              (item) =>
                item.media_id === media.id && item.source === media.source
            );
            const isExplicit =
              media.isAdult || media.source === 'shikimori';
            const needsBlur = !localShowNSFW && isExplicit;

            return (
              <div
                key={`${media.source}-${media.id}`}
                onClick={() => setSelectedMedia(media)}
                className="group cursor-pointer flex flex-col bg-[var(--panel-bg)] rounded-2xl overflow-hidden border border-[var(--border-color)] hover:border-[var(--primary)] transition-all shadow-lg"
              >
                <div className="aspect-[2/3] w-full bg-[var(--bg-base)] relative overflow-hidden">
                  {media.cover ? (
                    <FadeInImage
                      src={String(media.cover)}
                      alt={String(media.title)}
                      className={`absolute inset-0 w-full h-full object-cover ${
                        needsBlur
                          ? 'blur-2xl scale-125 opacity-40'
                          : 'group-hover:scale-105'
                      }`}
                    />
                  ) : (
                    <BookOpen
                      className="text-[var(--text-muted)] m-auto h-full"
                      size={40}
                    />
                  )}

                  <div className="absolute top-2 left-2">
                    <TypeBadge type={String(media.type)} />
                  </div>

                  {tracked && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onToggleFavorite(
                          tracked.id,
                          !!tracked.is_favorite
                        );
                      }}
                      className="absolute top-2 right-2 z-20 p-2 bg-black/40 hover:bg-black/60 backdrop-blur-md rounded-full text-white transition-all border border-white/10"
                    >
                      <Heart
                        size={16}
                        className={
                          tracked.is_favorite
                            ? 'fill-rose-500 text-rose-500'
                            : 'text-white'
                        }
                      />
                    </button>
                  )}

                  {media.isAiring && (
                    <span className="absolute bottom-2 left-2 text-[10px] bg-red-500 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                      {t('en-prod')}
                    </span>
                  )}

                  {needsBlur && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="bg-[var(--panel-bg)]/80 backdrop-blur-md p-3 rounded-full border border-[var(--border-color)]">
                        <EyeOff
                          size={24}
                          className="text-[var(--text-main)]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3.5 flex flex-col flex-grow justify-between">
                  <div>
                    <h3 className="font-bold text-[var(--text-main)] text-sm line-clamp-1">
                      {String(media.title)}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] font-medium mt-1">
                      {String(media.year || 'N/A')}
                    </p>
                  </div>

                  {tracked && (
                    <div className="mt-4 flex items-center justify-center gap-1.5 text-xs font-bold bg-[var(--primary)]/10 text-[var(--primary)] py-2 rounded-lg border border-[var(--primary)]/20">
                      <Check size={14} strokeWidth={3} /> {t('suivi')}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {debouncedQuery && filteredResults.length === 0 && !loading && (
        <div className="text-center py-10 text-[var(--text-muted)] flex flex-col items-center">
          <BookOpen className="mb-6 opacity-30" size={64} />
          <p className="text-lg font-medium mb-4">
            {t('aucun-resultat-pour')} "{debouncedQuery}"
          </p>
          <div className="w-full">
            <ManualAddForm
              user={user}
              fetchLibrary={fetchLibrary}
              userLibrary={userLibrary}
            />
          </div>
        </div>
      )}

      <div className="text-center opacity-50 py-10 pointer-events-none select-none flex flex-col items-center gap-2">
        <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest">
          {t('data_provided_by')}
        </p>
        <div className="flex justify-center gap-6 items-center text-[var(--text-muted)] font-bold text-xs">
          <img
            src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg"
            alt="TMDB"
            className="h-3 opacity-60"
          />
          <span>AniList</span>
          <span>Shikimori</span>
          <span>Hardcover</span>
        </div>
      </div>
    </div>
  );
};