import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  BellRing,
  BookOpen,
  Check,
  Clock,
  Download,
  Flame,
  FolderHeart,
  Globe,
  Languages,
  Loader2,
  LogOut,
  Moon,
  PlayCircle,
  Plus,
  Share,
  Smartphone,
  Sun,
  Trophy,
  Tv,
  User,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { VAPID_PUBLIC_KEY } from '../../config/env';
import type { LibraryItem, LibraryStatus } from '../../types/media';
import type { SelectOption } from '../../types/select';
import type { UserData } from '../../types/user';
import { useLang } from '../../contexts/LangContext';
import i18n from '../../locales/i18n';
import { getTrueProgress } from '../../utils/progress';
import { parseCsv } from '../../utils/csv';
import { urlBase64ToUint8Array } from '../../utils/urlBase64ToUint8Array';
import { fetchTMDB } from '../../services/tmdb';
import { fetchAniList } from '../../services/anilist';
import { Button } from '../ui/Button';
import { CustomSelect } from '../ui/CustomSelect';

interface ProfileScreenProps {
  user: UserData;
  library: LibraryItem[];
  onLogout: () => void | Promise<void>;
  onDelete: () => void | Promise<void>;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  onOpenRanking: () => void;
  fetchLibrary: () => void | Promise<void>;
  onOpenWrapped: (year: number) => void;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface ImportNotice {
  type: 'success' | 'error' | 'info';
  message: string;
}

const normalizeStr = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]/g, '');

export const ProfileScreen = ({
  user,
  library,
  onLogout,
  onDelete,
  theme,
  toggleTheme,
  onOpenRanking,
  fetchLibrary,
  onOpenWrapped,
}: ProfileScreenProps) => {
  const { t, lang, setLang } = useLang();

  const [importSource, setImportSource] = useState('');
  const [enrichmentProgress, setEnrichmentProgress] = useState({
    active: false,
    current: 0,
    total: 0,
  });
  const [importNotice, setImportNotice] = useState<ImportNotice | null>(null);
  const noticeTimeoutRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (noticeTimeoutRef.current) {
        window.clearTimeout(noticeTimeoutRef.current);
      }
    };
  }, []);

  const showNotice = (type: ImportNotice['type'], message: string) => {
    setImportNotice({ type, message });
    if (noticeTimeoutRef.current) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    noticeTimeoutRef.current = window.setTimeout(
      () => setImportNotice(null),
      4000
    );
  };

  const toggleLang = () => {
    const newLang: 'fr' | 'en' = lang === 'fr' ? 'en' : 'fr';
    void i18n.changeLanguage(newLang);
    setLang(newLang);
    try {
      window.localStorage.setItem('akasha_lang', newLang);
    } catch {
      // ignore
    }
  };

  const IMPORT_OPTIONS: SelectOption[] = [
    { value: '', label: t('importer-depuis'), disabled: true },
    { value: 'letterboxd', label: 'Letterboxd (CSV)' },
    { value: 'tvtime', label: 'TV Time (CSV)' },
    { value: 'mal', label: 'MyAnimeList (XML)' },
    { value: 'anilist', label: 'AniList (JSON)' },
  ];

  const wrappedYears = useMemo(() => {
    const years = new Set<number>();
    library.forEach((item) => {
      const dateStr = item.updated_at || item.created_at;
      if (!dateStr) return;
      const year = new Date(dateStr).getFullYear();
      if (!Number.isNaN(year)) years.add(year);
    });
    const sorted = Array.from(years).sort((a, b) => b - a);
    return sorted.length > 0 ? sorted : [new Date().getFullYear()];
  }, [library]);

  const gradientClasses = [
    'from-purple-600 via-rose-500 to-amber-500',
    'from-blue-600 via-teal-500 to-emerald-500',
    'from-fuchsia-600 via-pink-500 to-orange-500',
    'from-indigo-600 via-blue-500 to-cyan-500',
  ];

  const totalAdded = library.length;
  const totalCompleted = library.filter(
    (i) => i.status === 'completed'
  ).length;

  const watchableTypes = ['tv', 'movie', 'anime', 'youtube'];
  const readableTypes = ['manga', 'webtoon', 'book'];

  const watchableItems = library.filter((i) =>
    watchableTypes.includes(i.type)
  );

  const watchProgress = watchableItems.reduce(
    (acc, item) => acc + getTrueProgress(item),
    0
  );

  const readProgress = library
    .filter((i) => readableTypes.includes(i.type))
    .reduce((acc, item) => acc + getTrueProgress(item), 0);

  const totalInteractions = watchProgress + readProgress;

  const watchTimeMinutes = watchableItems.reduce((acc, item) => {
    let runtime = 24;
    if (item.runtime) runtime = item.runtime;
    else if (item.type === 'movie') runtime = 90;
    else if (item.type === 'tv') runtime = 50;
    else if (item.type === 'youtube') runtime = 10;
    return acc + getTrueProgress(item) * runtime;
  }, 0);

  const watchTimeHours = (watchTimeMinutes / 60).toFixed(1);

  const completionRate =
    totalAdded > 0
      ? Math.round((totalCompleted / totalAdded) * 100)
      : 0;

  const watchRatio =
    totalInteractions > 0
      ? Math.round((watchProgress / totalInteractions) * 100)
      : 0;

  const readRatio =
    totalInteractions > 0 ? 100 - watchRatio : 0;

  const totalEpisodesWatched = totalInteractions;

  const timezones = useMemo<SelectOption[]>(() => {
    try {
      const supported = (
        Intl as unknown as {
          supportedValuesOf?: (key: string) => string[];
        }
      ).supportedValuesOf;

      if (typeof supported === 'function') {
        const zones = supported('timeZone');
        if (Array.isArray(zones) && zones.length > 0) {
          return zones.map((tz) => ({
            value: tz,
            label: tz.replace(/_/g, ' '),
          }));
        }
      }
    } catch {
      // fallback
    }

    return [
      { value: 'Europe/Paris', label: 'Europe/Paris' },
      { value: 'America/New_York', label: 'America/New York' },
      { value: 'Asia/Tokyo', label: 'Asia/Tokyo' },
      { value: 'UTC', label: 'UTC' },
    ];
  }, []);

  const [userTz, setUserTz] = useState(
    user.user_metadata?.timezone ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      'Europe/Paris'
  );

  const handleTzChange = async (val: string) => {
    setUserTz(val);
    const { error } = await supabase.auth.updateUser({
      data: { timezone: val },
    });
    if (error) console.error(error.message);
  };

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [pushStatus, setPushStatus] = useState<
    'default' | 'granted' | 'denied' | 'unsupported'
  >('default');
  const [isPushLoading, setIsPushLoading] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean(
        (window.navigator as Navigator & { standalone?: boolean }).standalone
      );
    setIsStandalone(standalone);
    setIsIOS(
      /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase())
    );

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setPushStatus('unsupported');
    } else if (typeof Notification !== 'undefined') {
      setPushStatus(
        Notification.permission as 'default' | 'granted' | 'denied'
      );
    }

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDeferredPrompt(null);
  };

  const handleSubscribePush = async () => {
    if (pushStatus === 'unsupported' || !VAPID_PUBLIC_KEY) {
      setPushError(t('profile.notifications.unsupported'));
      return;
    }

    setIsPushLoading(true);
    setPushError(null);

    try {
      const permission = await Notification.requestPermission();
      setPushStatus(permission as 'default' | 'granted' | 'denied');

      if (permission === 'granted') {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey:
            urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as unknown as BufferSource,
        });

        const { error } = await supabase
          .from('push_subscriptions')
          .upsert(
            {
              user_id: user.id,
              subscription: subscription.toJSON(),
            },
            { onConflict: 'user_id, subscription' }
          );

        if (error) throw error;
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(msg);
      setPushError(`${t('profile.notifications.push_error')} ${msg}`);
    } finally {
      setIsPushLoading(false);
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(library, null, 2);
    const dataUri =
      'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute(
      'download',
      `akasha_backup_${new Date().toISOString().split('T')[0]}.json`
    );
    linkElement.click();
  };

  const processEnrichmentQueue = async (
    itemsToEnrich: Partial<LibraryItem>[]
  ) => {
    setEnrichmentProgress({
      active: true,
      current: 0,
      total: itemsToEnrich.length,
    });

    for (let i = 0; i < itemsToEnrich.length; i++) {
      const item = itemsToEnrich[i];
      let coverFound: string | null = null;
      let descriptionFound = '';
      let realMediaId = item.media_id;
      let totalEpsFound: number | null = null;
      let titleFound: string | null = null;
      let typeFound: string | null = null;

      try {
        if (
          item.source === 'tmdb' ||
          item.type === 'movie' ||
          item.type === 'tv'
        ) {
          const results = await fetchTMDB(item.title || '', lang);
          if (results && results.length > 0) {
            coverFound = results[0].cover;
            descriptionFound = results[0].description;
            realMediaId = results[0].id;
            totalEpsFound = results[0].totalEpisodes ?? null;
          }
        } else if (
          item.source === 'anilist' ||
          item.type === 'anime' ||
          item.type === 'manga'
        ) {
          const isIdOnly = item.title?.startsWith('[ID:');

          if (isIdOnly) {
            const extractId = item.title?.replace(/[^0-9]/g, '') || '0';
            const res = await fetch('https://graphql.anilist.co', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              body: JSON.stringify({
                query: `query ($id: Int) {
                  Media(id: $id) {
                    id
                    title { romaji english }
                    coverImage { large }
                    description
                    episodes
                    type
                  }
                }`,
                variables: { id: parseInt(extractId, 10) },
              }),
            });

            if (res.ok) {
              const data = await res.json();
              const media = data?.data?.Media;
              if (media) {
                coverFound = media.coverImage?.large || null;
                descriptionFound = String(
                  (media.description || '').replace(/<[^>]*>?/gm, '')
                );
                realMediaId = String(media.id);
                totalEpsFound = media.episodes ?? null;
                titleFound =
                  media.title?.english || media.title?.romaji || null;
                typeFound = media.type === 'MANGA' ? 'manga' : 'anime';
              }
            }
          } else {
            const results = await fetchAniList(item.title || '');
            if (results && results.length > 0) {
              coverFound = results[0].cover;
              descriptionFound = results[0].description;
              realMediaId = results[0].id;
              totalEpsFound = results[0].totalEpisodes ?? null;
            }
          }
        }

        const updates: Partial<LibraryItem> = {
          cover_url: coverFound,
          description: descriptionFound,
          media_id: realMediaId,
        };

        if (totalEpsFound != null) updates.total_episodes = totalEpsFound;
        if (titleFound) updates.title = titleFound;
        if (typeFound) updates.type = typeFound;

        if (
          coverFound ||
          realMediaId !== item.media_id ||
          titleFound
        ) {
          const { error } = await supabase
            .from('user_media')
            .update(updates)
            .match({
              user_id: user.id,
              media_id: item.media_id,
            });
          if (error) console.error(error.message);
        }
      } catch (e) {
        console.warn(
          `Impossible de fetcher les données pour ${item.title}`,
          e
        );
      }

      setEnrichmentProgress((prev) => ({ ...prev, current: i + 1 }));
      await new Promise<void>((resolve) =>
        window.setTimeout(resolve, 300)
      );
    }

    setEnrichmentProgress({ active: false, current: 0, total: 0 });
    await fetchLibrary();
    showNotice('success', t('profile.enrichment.done'));
  };

  const handleSmartImport = (
    e: ChangeEvent<HTMLInputElement>,
    sourceFormat: string
  ) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setImportSource('');

    const reader = new FileReader();

    reader.onload = async (event) => {
      const content = event.target?.result as string;
      let parsedItems: Partial<LibraryItem>[] = [];

      try {
        if (sourceFormat === 'letterboxd') {
          const isWatchlist = file.name.toLowerCase().includes('watchlist');
          const defaultStatus: LibraryStatus = isWatchlist
            ? 'planning'
            : 'completed';
          const defaultProgress = isWatchlist ? 0 : 1;

          const rows = parseCsv(content);
          if (rows.length === 0) throw new Error('CSV vide');

          const headers = rows[0].map((h) => h.trim().toLowerCase());
          const nameIndex = headers.findIndex(
            (h) => h.includes('name') || h.includes('title')
          );
          const yearIndex = headers.findIndex((h) => h.includes('year'));

          if (nameIndex === -1) throw new Error('Colonne titre introuvable');

          parsedItems = rows.slice(1).map((row) => {
            const title = (row[nameIndex] || '').trim() || 'Inconnu';
            const year =
              yearIndex >= 0 ? (row[yearIndex] || '').trim() : '';
            return {
              user_id: user.id,
              media_id: `lb_${normalizeStr(title)}_${year}`,
              source: 'tmdb',
              type: 'movie',
              title,
              year,
              status: defaultStatus,
              progress: defaultProgress,
              total_episodes: 1,
              cover_url: null,
            };
          });
        } else if (sourceFormat === 'mal') {
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(content, 'text/xml');
          const animes = Array.from(xmlDoc.getElementsByTagName('anime'));

          const statusMap: Record<string, LibraryStatus> = {
            Completed: 'completed',
            Watching: 'watching',
            'Plan to Watch': 'planning',
            'On-Hold': 'on_hold',
            Dropped: 'on_hold',
          };

          parsedItems = animes.map((anime) => {
            const statusRaw =
              anime.getElementsByTagName('my_status')[0]?.textContent || '';
            const title =
              anime
                .getElementsByTagName('series_title')[0]
                ?.textContent?.trim() || 'Inconnu';

            const watchedEps =
              parseInt(
                anime.getElementsByTagName('my_watched_episodes')[0]
                  ?.textContent || '0',
                10
              ) || 0;

            const totalEps =
              parseInt(
                anime.getElementsByTagName('series_episodes')[0]
                  ?.textContent || '0',
                10
              ) || 0;

            const malId =
              anime.getElementsByTagName('series_animedb_id')[0]
                ?.textContent || '';

            return {
              user_id: user.id,
              media_id: `mal_${malId || normalizeStr(title)}`,
              source: 'anilist',
              type: 'anime',
              title,
              progress: watchedEps,
              total_episodes: totalEps > 0 ? totalEps : null,
              status: statusMap[statusRaw] || 'completed',
              cover_url: null,
            };
          });
        } else if (sourceFormat === 'tvtime') {
          const rows = parseCsv(content);
          if (rows.length === 0) throw new Error('CSV vide');

          const headers = rows[0].map((h) => h.trim().toLowerCase());
          let nameIndex = headers.findIndex(
            (h) =>
              h === 'series_name' ||
              h === 'show_name' ||
              h === 'tv show name'
          );

          if (nameIndex === -1) {
            nameIndex = headers.findIndex(
              (h) =>
                (h.includes('name') ||
                  h.includes('title') ||
                  h.includes('show')) &&
                !h.includes('id')
            );
          }

          if (nameIndex === -1) {
            throw new Error(
              'Impossible de trouver la colonne du titre dans ce fichier TV Time.'
            );
          }

          const seenIndex = headers.findIndex(
            (h) => h === 'seen' || h === 'watched' || h === 'is_seen'
          );

          const showsMap = new Map<
            string,
            { progress: number; total: number }
          >();

          rows.slice(1).forEach((row) => {
            const title = (row[nameIndex] || '').trim();
            if (!title) return;

            let isSeen = false;
            if (seenIndex !== -1 && row[seenIndex] != null) {
              const val = row[seenIndex].trim().toLowerCase();
              isSeen = val === 'true' || val === '1' || val === 'yes';
            } else {
              isSeen = true;
            }

            const existing = showsMap.get(title);
            if (!existing) {
              showsMap.set(title, {
                progress: isSeen ? 1 : 0,
                total: 1,
              });
            } else {
              existing.total += 1;
              if (isSeen) existing.progress += 1;
            }
          });

          showsMap.forEach((data, title) => {
            let status: LibraryStatus = 'watching';
            if (data.progress === 0) status = 'planning';
            else if (data.progress >= data.total && data.total > 0) {
              status = 'completed';
            }

            parsedItems.push({
              user_id: user.id,
              media_id: `tvt_${normalizeStr(title)}`,
              source: 'tmdb',
              type: 'tv',
              title,
              status,
              progress: data.progress,
              total_episodes: data.total,
              cover_url: null,
            });
          });
        } else if (sourceFormat === 'anilist') {
          const anilistData = JSON.parse(content) as {
            lists?: any[];
          };

          if (!Array.isArray(anilistData.lists)) {
            throw new Error(
              "Format AniList invalide. Ce fichier ne contient pas l'objet 'lists'."
            );
          }

          const statusMap: Record<number, LibraryStatus> = {
            0: 'watching',
            1: 'planning',
            2: 'completed',
            3: 'on_hold',
            4: 'on_hold',
            5: 'watching',
          };

          parsedItems = anilistData.lists.map((entry: any) => ({
            user_id: user.id,
            media_id: `al_${entry.series_id}`,
            source: 'anilist',
            type: 'anime',
            title: `[ID:${entry.series_id}]`,
            progress: entry.progress || 0,
            status: statusMap[entry.status] ?? 'completed',
            cover_url: null,
          }));
        } else {
          throw new Error('Parseur non finalisé pour cette plateforme.');
        }

        if (parsedItems.length === 0) {
          throw new Error('Aucune donnée valide trouvée.');
        }

        const existingTitles = new Set(
          library.map((item) => normalizeStr(item.title))
        );
        const seenInFile = new Set<string>();
        const newItemsToImport: Partial<LibraryItem>[] = [];

        parsedItems.forEach((item) => {
          const normTitle = normalizeStr(item.title || '');
          if (
            !existingTitles.has(normTitle) &&
            !seenInFile.has(normTitle)
          ) {
            seenInFile.add(normTitle);
            newItemsToImport.push(item);
          }
        });

        if (newItemsToImport.length === 0) {
          showNotice('info', t('profile.alerts.import_no_new'));
          return;
        }

        const { error } = await supabase
          .from('user_media')
          .upsert(newItemsToImport, {
            onConflict: 'user_id, media_id, source',
          });

        if (error) throw error;

        await fetchLibrary();
        showNotice(
          'success',
          t('profile.alerts.import_success', {
            count: newItemsToImport.length,
          })
        );
        void processEnrichmentQueue(newItemsToImport);
      } catch (err) {
        console.error(err);
        showNotice('error', t('profile.alerts.import_error'));
      }
    };

    reader.onerror = () => {
      showNotice('error', t('profile.alerts.import_error'));
    };

    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pb-24 sm:pb-0 pt-6">
      <div className="bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-3xl p-4 sm:p-10 shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-[var(--bg-base)] rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-[var(--border-color)] shadow-xl text-[var(--primary)]">
            <User size={32} />
          </div>
          <h2 className="text-2xl font-black text-[var(--text-main)]">
            {t('profile.title')}
          </h2>
          <p className="text-[var(--text-muted)] font-medium mt-1 mb-6">
            {String(user.email || '')}
          </p>

          <Button
            onClick={onOpenRanking}
            className="mx-auto !px-6 !py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white border-0 shadow-lg shadow-orange-500/20"
          >
            <Trophy size={18} /> {t('profile.ranking.button')}
          </Button>
        </div>

        {importNotice && (
          <div
            className={`mb-6 p-3 text-sm font-bold rounded-xl border ${
              importNotice.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                : importNotice.type === 'error'
                ? 'bg-red-500/10 text-red-500 border-red-500/30'
                : 'bg-amber-500/10 text-amber-500 border-amber-500/30'
            }`}
          >
            {importNotice.message}
          </div>
        )}

        <div className="mb-10 pt-4 border-t border-[var(--border-color)]">
          <div className="flex items-center gap-2 mb-4">
            <Flame className="text-rose-500" size={24} />
            <h3 className="font-black text-xl text-[var(--text-main)]">
              Wrapped
            </h3>
          </div>
          <div className="flex gap-4 overflow-x-auto custom-scrollbar pb-4 snap-x pr-4">
            {wrappedYears.map((y, i) => (
              <div
                key={y}
                onClick={() => onOpenWrapped(y)}
                className={`snap-start shrink-0 w-36 h-48 rounded-3xl p-5 flex flex-col justify-end cursor-pointer shadow-lg hover:-translate-y-2 hover:shadow-xl transition-all bg-gradient-to-br ${
                  gradientClasses[i % gradientClasses.length]
                }`}
              >
                <div className="mt-auto pointer-events-none">
                  <h4 className="text-4xl font-black text-white leading-none drop-shadow-md">
                    {y}
                  </h4>
                  <p className="text-[10px] font-black text-white/80 mt-1 uppercase tracking-widest bg-black/20 w-fit px-2 py-1 rounded border border-white/20">
                    Wrapped
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8 bg-purple-500/10 border border-purple-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <FolderHeart className="text-purple-500" size={24} />
            <h3 className="font-bold text-[var(--text-main)] text-lg">
              {t('profile.data.title')}
            </h3>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            {t('profile.data.description')}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              onClick={handleExport}
              className="flex-1 bg-purple-600 hover:bg-purple-700 !py-3"
            >
              <Download size={18} /> {t('profile.data.export')}
            </Button>

            <div className="flex-1 relative">
              <input
                type="file"
                accept=".json,.csv,.xml"
                ref={fileInputRef}
                onChange={(e) => handleSmartImport(e, importSource)}
                className="hidden"
              />
              <CustomSelect
                value={importSource}
                onChange={(val) => {
                  if (val) {
                    setImportSource(val);
                    fileInputRef.current?.click();
                  }
                }}
                options={IMPORT_OPTIONS}
                className="bg-[var(--panel-bg-alt)] border border-[var(--border-color)] text-[var(--text-main)] w-full !py-3"
                placement="top"
              />
            </div>
          </div>

          {enrichmentProgress.active && (
            <div className="mt-4 p-4 bg-[var(--bg-base)] border border-amber-500/30 rounded-xl animate-in fade-in">
              <div className="flex justify-between items-end mb-2">
                <span className="text-xs font-bold text-amber-500 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" />{' '}
                  {t('profile.enrichment.loading')}
                </span>
                <span className="text-xs font-bold text-[var(--text-main)]">
                  {enrichmentProgress.current} /{' '}
                  {enrichmentProgress.total}
                </span>
              </div>
              <div className="h-2 w-full bg-[var(--panel-bg)] rounded-full overflow-hidden border border-[var(--border-color)]">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      enrichmentProgress.total > 0
                        ? (enrichmentProgress.current /
                            enrichmentProgress.total) *
                          100
                        : 0
                    }%`,
                  }}
                />
              </div>
              <p className="text-[10px] text-[var(--text-muted)] mt-2 italic">
                {t('profile.enrichment.dont_close')}
              </p>
            </div>
          )}
        </div>

        <div className="mb-8 bg-blue-500/10 border border-blue-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <Smartphone className="text-blue-500" size={24} />
            <h3 className="font-bold text-[var(--text-main)] text-lg">
              {t('profile.application.heading')}
            </h3>
          </div>

          {!isStandalone ? (
            <>
              <p className="text-sm text-[var(--text-muted)]">
                {t('profile.application.install.description')}
              </p>
              {deferredPrompt ? (
                <Button
                  onClick={() => void handleInstallClick()}
                  className="w-full !py-3 bg-blue-600 hover:bg-blue-700"
                >
                  <Download size={18} />{' '}
                  {t('profile.application.install.button')}
                </Button>
              ) : isIOS ? (
                <div className="bg-[var(--bg-base)] p-4 rounded-xl border border-[var(--border-color)] text-sm text-[var(--text-main)]">
                  <p className="font-bold mb-2">
                    {t('profile.application.ios.title')}
                  </p>
                  <ol className="list-decimal pl-5 space-y-2 text-[var(--text-muted)]">
                    <li>
                      {t('profile.application.ios.step1.before')}{' '}
                      <Share size={14} className="inline mx-1" />{' '}
                      {t('profile.application.ios.step1.after')}
                    </li>
                    <li>
                      {t('profile.application.ios.step2.before')}{' '}
                      <strong>
                        {t('profile.application.ios.step2.highlight')}
                      </strong>{' '}
                      <Plus
                        size={14}
                        className="inline mx-1 border border-current rounded-sm"
                      />
                      {t('profile.application.ios.step2.after')}
                    </li>
                    <li>{t('profile.application.ios.step3')}</li>
                  </ol>
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)] italic text-center">
                  {t('profile.application.install.note')}
                </p>
              )}
            </>
          ) : (
            <div className="bg-[var(--bg-base)] p-4 rounded-xl border border-[var(--border-color)]">
              <p className="text-sm text-[var(--text-main)] font-bold mb-2 flex items-center gap-2">
                <BellRing size={16} className="text-blue-500" />
                {t('profile.notifications.heading')}
              </p>
              <p className="text-xs text-[var(--text-muted)] mb-4">
                {t('profile.notifications.description')}
              </p>

              {pushStatus === 'granted' ? (
                <div className="flex items-center justify-center gap-2 text-sm font-bold text-emerald-500 bg-emerald-500/10 py-3 rounded-xl border border-emerald-500/20">
                  <Check size={18} /> {t('profile.notifications.enabled')}
                </div>
              ) : pushStatus === 'denied' ? (
                <div className="text-xs text-red-500 text-center bg-red-500/10 p-3 rounded-xl">
                  {t('profile.notifications.denied')}
                </div>
              ) : (
                <Button
                  onClick={() => void handleSubscribePush()}
                  disabled={isPushLoading}
                  className="w-full !py-3 bg-blue-600 hover:bg-blue-700"
                >
                  {isPushLoading ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    t('profile.notifications.enable_button')
                  )}
                </Button>
              )}

              {pushError && (
                <p className="text-xs text-red-500 mt-3 text-center">
                  {pushError}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="sm:hidden flex items-center justify-between p-4 bg-[var(--bg-base)] rounded-2xl border border-[var(--border-color)] mb-8">
          <span className="font-bold text-[var(--text-main)]">
            {t('profile.theme.mobileLabel')}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2.5 bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-xl text-[var(--primary)] shadow-sm"
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>

        <div className="bg-[var(--bg-base)] rounded-2xl p-6 mb-8 border border-[var(--border-color)]">
          <div className="mb-8">
            <div className="flex justify-between items-end mb-3">
              <h3 className="text-sm font-bold text-[var(--text-muted)] uppercase tracking-wider">
                {t('profile.stats.completion.title')}
              </h3>
              <span className="text-3xl font-black text-emerald-500 leading-none">
                {completionRate}
              </span>
            </div>
            <div className="h-3 w-full bg-[var(--panel-bg)] rounded-full overflow-hidden border border-[var(--border-color)]">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-1000"
                style={{ width: `${completionRate}%` }}
              />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-2 font-medium">
              {totalCompleted}{' '}
              {t('profile.stats.completion.meta', { count: totalAdded })}
            </p>
          </div>

          <div>
            <div className="flex justify-between items-end mb-3">
              <h3 className="text-sm font-bold text-[var(--text-muted)] uppercase tracking-wider">
                {t('profile.stats.screen_vs_reading.title')}
              </h3>
            </div>

            <div className="flex h-4 w-full bg-[var(--panel-bg)] rounded-full overflow-hidden border border-[var(--border-color)] mb-3">
              {totalInteractions === 0 ? (
                <div className="h-full w-full bg-[var(--border-color)]" />
              ) : (
                <>
                  <div
                    className="h-full bg-blue-500 transition-all duration-1000"
                    style={{ width: `${watchRatio}%` }}
                  />
                  <div
                    className="h-full bg-purple-500 transition-all duration-1000"
                    style={{ width: `${readRatio}%` }}
                  />
                </>
              )}
            </div>

            <div className="flex justify-between text-xs font-bold">
              <div className="flex items-center gap-1.5 text-blue-500">
                <Tv size={14} /> {watchRatio}%{' '}
                {t('profile.stats.screen_vs_reading.binge_watching')}
              </div>
              <div className="flex items-center gap-1.5 text-purple-500">
                {readRatio}%{' '}
                {t('profile.stats.screen_vs_reading.reading')}{' '}
                <BookOpen size={14} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-4 mb-10">
          <div className="bg-blue-500/10 border border-blue-500/20 p-2.5 sm:p-4 rounded-xl sm:rounded-2xl flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-blue-500 text-white rounded-lg sm:rounded-xl">
              <FolderHeart className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-2xl font-black text-[var(--text-main)] leading-none truncate">
                {totalAdded}
              </p>
              <p className="text-[9px] sm:text-xs font-bold text-blue-500 uppercase tracking-wider mt-1 truncate">
                {t('profile.cards.added')}
              </p>
            </div>
          </div>

          <div className="bg-emerald-500/10 border border-emerald-500/20 p-2.5 sm:p-4 rounded-xl sm:rounded-2xl flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-emerald-500 text-white rounded-lg sm:rounded-xl">
              <Check className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-2xl font-black text-[var(--text-main)] leading-none truncate">
                {totalCompleted}
              </p>
              <p className="text-[9px] sm:text-xs font-bold text-emerald-500 uppercase tracking-wider mt-1 truncate">
                {t('profile.cards.finished')}
              </p>
            </div>
          </div>

          <div className="bg-rose-500/10 border border-rose-500/20 p-2.5 sm:p-4 rounded-xl sm:rounded-2xl flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-rose-500 text-white rounded-lg sm:rounded-xl">
              <Clock className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-2xl font-black text-[var(--text-main)] leading-none truncate">
                {watchTimeHours}
                <span className="text-xs sm:text-sm">h</span>
              </p>
              <p className="text-[9px] sm:text-xs font-bold text-rose-500 uppercase tracking-wider mt-1 truncate">
                {t('profile.cards.watchtime')}
              </p>
            </div>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 p-2.5 sm:p-4 rounded-xl sm:rounded-2xl flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-amber-500 text-white rounded-lg sm:rounded-xl">
              <PlayCircle className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-lg sm:text-2xl font-black text-[var(--text-main)] leading-none truncate">
                {totalEpisodesWatched}
              </p>
              <p className="text-[9px] sm:text-xs font-bold text-amber-500 uppercase tracking-wider mt-1 truncate">
                {t('profile.cards.episodes')}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2 flex items-center gap-2">
            <Globe size={14} /> {t('profile.timezone.label')}
          </label>
          <CustomSelect
            value={String(userTz)}
            onChange={(val) => void handleTzChange(val)}
            options={timezones}
            placement="top"
            className="bg-[var(--bg-base)] border-[var(--border-color)] text-[var(--text-main)]"
          />
          <p className="text-[10px] text-[var(--text-muted)] mt-2 italic">
            {t('profile.timezone.description')}
          </p>
        </div>

        <div className="sm:hidden flex items-center justify-between p-4 bg-[var(--bg-base)] rounded-2xl border border-[var(--border-color)] mb-8">
          <span className="font-bold text-[var(--text-main)] flex items-center gap-2">
            <Languages size={20} className="text-[var(--primary)]" />{' '}
            {t('profile.language.mobileTitle')}
          </span>
          <button
            type="button"
            onClick={toggleLang}
            className="p-2.5 bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-xl text-[var(--primary)] shadow-sm font-black text-xs"
          >
            {lang === 'fr'
              ? t('profile.language.short.fr')
              : t('profile.language.short.en')}
          </button>
        </div>

        <div className="space-y-3 pt-6 border-t border-[var(--border-color)]">
          <Button
            variant="secondary"
            className="w-full !py-3"
            onClick={() => void onLogout()}
          >
            <LogOut size={18} /> {t('profile.actions.logout')}
          </Button>
          <button
            type="button"
            onClick={() => void onDelete()}
            className="w-full py-3 text-xs font-bold text-[var(--text-muted)] hover:text-red-500 transition-colors"
          >
            {t('profile.actions.delete')}
          </button>
        </div>
      </div>
    </div>
  );
};