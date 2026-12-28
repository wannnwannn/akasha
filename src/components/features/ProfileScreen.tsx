import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Activity,
  ArrowUpRight,
  BellRing,
  Check,
  ChevronRight,
  Download,
  FolderHeart,
  Globe,
  Languages,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Moon,
  Plus,
  Share,
  Smartphone,
  Sun,
  Trash2,
  Trophy,
  Upload,
  User,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { VAPID_PUBLIC_KEY } from '../../config/env';
import type { LibraryItem, LibraryStatus } from '../../types/media';
import type { SelectOption } from '../../types/select';
import type { UserData } from '../../types/user';
import type { DashboardViewMode } from '../../hooks/useFilters';
import { useLang } from '../../contexts/LangContext';
import i18n from '../../locales/i18n';
import { getTrueProgress } from '../../utils/progress';
import { parseCsv } from '../../utils/csv';
import { urlBase64ToUint8Array } from '../../utils/urlBase64ToUint8Array';
import { fetchTMDB } from '../../services/tmdb';
import { fetchAniList } from '../../services/anilist';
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
  dashboardViewMode: DashboardViewMode;
  onChangeDashboardView: (mode: DashboardViewMode) => void;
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
  dashboardViewMode,
  onChangeDashboardView,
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
      3500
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

        if (coverFound || realMediaId !== item.media_id || titleFound) {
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

  const copy =
    lang === 'fr'
      ? {
          stats: 'Statistiques',
          preferences: 'Préférences',
          account: 'Compte',
          installed: 'Installée',
          browser: 'Navigateur',
          displayTitle: 'Affichage de la bibliothèque',
          displayDesc: 'Grille ou liste sur ordinateur.',
          language: 'Langue',
          grid: 'Grille',
          list: 'Liste',
        }
      : {
          stats: 'Statistics',
          preferences: 'Preferences',
          account: 'Account',
          installed: 'Installed',
          browser: 'Browser',
          displayTitle: 'Library layout',
          displayDesc: 'Grid or list on desktop.',
          language: 'Language',
          grid: 'Grid',
          list: 'List',
        };

  const numberLocale = lang === 'fr' ? 'fr-FR' : 'en-US';
  const formatInt = new Intl.NumberFormat(numberLocale);
  const formatWatchTime = new Intl.NumberFormat(numberLocale, {
    maximumFractionDigits: 1,
  });

  const email = String(user.email || '');
  const initial = email.trim().charAt(0).toUpperCase();

  const wrappedYear = wrappedYears[0];

  const cardHeaderClass =
    'flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] mb-4';
  const cardClass =
    'bg-[var(--panel-bg)] border border-[var(--card-border)] rounded-2xl p-5 sm:p-6';

  return (
    <div className="relative w-full min-h-screen overflow-x-clip bg-[var(--bg-base)] text-[var(--text-main)]">
      <div
        aria-hidden="true"
        className="akasha-aurora-container"
        style={{ height: '420px' }}
      >
        <div className="akasha-aurora-ribbon akasha-aurora-ribbon-1" />
        <div className="akasha-aurora-ribbon akasha-aurora-ribbon-2" />
        <div className="akasha-aurora-ribbon akasha-aurora-ribbon-3" />
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-8 pt-[calc(1.25rem+env(safe-area-inset-top))] md:pt-[calc(var(--navbar-height)+1.5rem)] pb-[calc(10.5rem+env(safe-area-inset-bottom))] md:pb-24">
        {/* Identité */}
        <header className="flex items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-[var(--glass-bg)] border border-[var(--glass-border)] backdrop-blur-md flex items-center justify-center text-[var(--text-main)] text-xl font-bold">
              {initial ? initial : <User size={24} />}
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
                {t('profile.title')}
              </h1>
              <p className="text-sm text-[var(--text-muted)] truncate">
                {email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="md:hidden w-10 h-10 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] backdrop-blur-md flex items-center justify-center text-[var(--text-main)] transition-colors active:scale-[0.96]"
              aria-label={t('changer-le-theme')}
              title={t('changer-le-theme')}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button
              type="button"
              onClick={onOpenRanking}
              className="h-10 px-4 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] backdrop-blur-md text-sm font-medium text-[var(--text-main)] flex items-center gap-2 transition-colors active:scale-[0.97]"
            >
              <Trophy size={16} className="text-[var(--primary)]" />
              <span>{t('profile.ranking.button')}</span>
            </button>
          </div>
        </header>

        {importNotice && (
          <div
            className={`mb-6 p-3 text-xs font-bold rounded-xl border ${
              importNotice.type === 'success'
                ? 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]'
                : importNotice.type === 'error'
                ? 'bg-red-500/10 text-red-400 border-red-500/30'
                : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
            }`}
          >
            {importNotice.message}
          </div>
        )}

        {/* Bento grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-6 items-start">
          {/* Colonne gauche : Activité */}
          <div className="flex flex-col gap-6 min-w-0">
            <div>
              <button
                type="button"
                onClick={() => onOpenWrapped(wrappedYear)}
                className="group relative w-full min-h-[156px] rounded-2xl overflow-hidden p-6 flex items-end justify-between border border-[var(--card-border)] text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                style={{
                  backgroundColor: 'var(--panel-bg)',
                  backgroundImage:
                    theme === 'dark'
                      ? 'radial-gradient(120% 120% at 85% 15%, color-mix(in srgb, var(--primary) 22%, transparent) 0%, transparent 55%)'
                      : 'radial-gradient(120% 120% at 85% 15%, color-mix(in srgb, var(--primary) 12%, transparent) 0%, transparent 55%)',
                }}
              >
                <div>
                  <div className="text-5xl font-bold tracking-tight tabular-nums leading-none text-[var(--text-main)]">
                    {wrappedYear}
                  </div>
                  <div className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)] mt-2">
                    Akasha Wrapped
                  </div>
                </div>
                <div className="w-10 h-10 rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] backdrop-blur-md flex items-center justify-center text-[var(--text-main)] transition-transform duration-200 group-hover:translate-x-1">
                  <ArrowUpRight size={18} strokeWidth={2} />
                </div>
              </button>

              {wrappedYears.length > 1 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {wrappedYears.slice(1).map((year) => (
                    <button
                      key={year}
                      type="button"
                      onClick={() => onOpenWrapped(year)}
                      className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                    >
                      {year}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <section className={cardClass}>
              <h2 className={cardHeaderClass}>
                <Activity size={15} strokeWidth={2} />
                <span>{copy.stats}</span>
              </h2>

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="bg-[var(--glass-bg)] border border-[var(--card-border)] rounded-xl p-4">
                  <div className="text-2xl font-bold tabular-nums tracking-tight text-[var(--text-main)] leading-none">
                    {formatInt.format(totalAdded)}
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mt-1.5">
                    {t('profile.cards.added')}
                  </div>
                </div>

                <div className="bg-[var(--glass-bg)] border border-[var(--card-border)] rounded-xl p-4">
                  <div className="text-2xl font-bold tabular-nums tracking-tight text-[var(--text-main)] leading-none">
                    {formatInt.format(totalCompleted)}
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mt-1.5">
                    {t('profile.cards.finished')}
                  </div>
                </div>

                <div className="bg-[var(--glass-bg)] border border-[var(--card-border)] rounded-xl p-4">
                  <div className="text-2xl font-bold tabular-nums tracking-tight text-[var(--text-main)] leading-none">
                    {formatWatchTime.format(watchTimeMinutes / 60)}
                    <span className="text-sm font-medium text-[var(--text-muted)] ml-0.5">
                      h
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mt-1.5">
                    {t('profile.cards.watchtime')}
                  </div>
                </div>

                <div className="bg-[var(--glass-bg)] border border-[var(--card-border)] rounded-xl p-4">
                  <div className="text-2xl font-bold tabular-nums tracking-tight text-[var(--text-main)] leading-none">
                    {formatInt.format(totalInteractions)}
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mt-1.5">
                    {t('profile.cards.episodes')}
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <div className="flex items-end justify-between gap-3 mb-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('profile.stats.completion.title')}
                    </span>
                    <span className="text-2xl font-bold tabular-nums leading-none text-[var(--text-main)]">
                      {completionRate}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-[var(--border-color)]/45">
                    <div
                      className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${completionRate}%` }}
                    />
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-1.5">
                    {formatInt.format(totalCompleted)}{' '}
                    {t('profile.stats.completion.meta', {
                      count: totalAdded,
                    })}
                  </p>
                </div>

                <div>
                  <div className="flex items-end justify-between gap-3 mb-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('profile.stats.screen_vs_reading.title')}
                    </span>
                  </div>

                  <div className="h-2 rounded-full overflow-hidden bg-[var(--border-color)]/45 flex">
                    {totalInteractions === 0 ? null : (
                      <>
                        <div
                          className="h-full bg-[var(--primary)]"
                          style={{ width: `${watchRatio}%` }}
                        />
                        <div
                          className="h-full bg-[var(--format-book)]"
                          style={{ width: `${readRatio}%` }}
                        />
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 mt-2 text-xs font-medium">
                    <div className="flex items-center gap-1.5 text-[var(--text-main)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--primary)] inline-block" />
                      <span>
                        {watchRatio}%{' '}
                        {t('profile.stats.screen_vs_reading.binge_watching')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--format-book)] inline-block" />
                      <span>
                        {readRatio}%{' '}
                        {t('profile.stats.screen_vs_reading.reading')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Colonne droite : Paramètres */}
          <div className="flex flex-col gap-6 min-w-0">
            <section className={cardClass}>
              <h2 className={cardHeaderClass}>
                <Languages size={15} strokeWidth={2} />
                <span>{copy.preferences}</span>
              </h2>

              <div className="divide-y divide-[var(--card-border)]">
                <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-main)]">
                      {copy.displayTitle}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">
                      {copy.displayDesc}
                    </div>
                  </div>

                  <div className="p-1 rounded-xl bg-[var(--glass-bg)] border border-[var(--card-border)] flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-pressed={dashboardViewMode === 'grid'}
                      onClick={() => onChangeDashboardView('grid')}
                      className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors active:scale-[0.97] ${
                        dashboardViewMode === 'grid'
                          ? 'bg-[var(--primary)] text-[var(--primary-contrast)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <LayoutGrid size={14} />
                      {copy.grid}
                    </button>
                    <button
                      type="button"
                      aria-pressed={dashboardViewMode === 'list'}
                      onClick={() => onChangeDashboardView('list')}
                      className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors active:scale-[0.97] ${
                        dashboardViewMode === 'list'
                          ? 'bg-[var(--primary)] text-[var(--primary-contrast)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <List size={14} />
                      {copy.list}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-main)]">
                      {copy.language}
                    </div>
                  </div>

                  <div className="p-1 rounded-xl bg-[var(--glass-bg)] border border-[var(--card-border)] flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-pressed={lang === 'fr'}
                      onClick={() => {
                        if (lang !== 'fr') toggleLang();
                      }}
                      className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors active:scale-[0.97] ${
                        lang === 'fr'
                          ? 'bg-[var(--primary)] text-[var(--primary-contrast)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      FR
                    </button>
                    <button
                      type="button"
                      aria-pressed={lang === 'en'}
                      onClick={() => {
                        if (lang !== 'en') toggleLang();
                      }}
                      className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors active:scale-[0.97] ${
                        lang === 'en'
                          ? 'bg-[var(--primary)] text-[var(--primary-contrast)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>

                <div className="py-2 last:pb-0">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-1">
                    <Globe size={14} />
                    {t('profile.timezone.label')}
                  </label>
                  <CustomSelect
                    value={String(userTz)}
                    onChange={(val) => void handleTzChange(val)}
                    options={timezones}
                    placement="top"
                    className="!min-h-[48px] !h-12 !px-2 !-mx-2 !bg-transparent !border-transparent !rounded-xl hover:!bg-[var(--glass-bg)] !text-sm !font-medium !text-[var(--text-main)]"
                  />
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    {t('profile.timezone.description')}
                  </p>
                </div>
              </div>
            </section>

            <section className={cardClass}>
              <h2 className={cardHeaderClass}>
                <FolderHeart size={15} strokeWidth={2} />
                <span>{t('profile.data.title')}</span>
              </h2>

              <p className="text-sm text-[var(--text-muted)] mb-4">
                {t('profile.data.description')}
              </p>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  className="min-h-[48px] px-4 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] flex items-center justify-between w-full text-sm font-medium text-[var(--text-main)] transition-colors active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2.5">
                    <Download size={16} strokeWidth={2} />
                    {t('profile.data.export')}
                  </span>
                  <ChevronRight
                    size={15}
                    className="text-[var(--text-muted)]"
                  />
                </button>

                <div className="relative w-full">
                  <Upload
                    size={16}
                    strokeWidth={2}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-main)] pointer-events-none z-10"
                  />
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
                    className="!min-h-[48px] !h-12 !py-0 !pl-10 !pr-4 !rounded-xl !bg-[var(--glass-bg)] hover:!bg-[var(--glass-bg-hover)] !border-[var(--glass-border)] !text-sm !font-medium !text-[var(--text-main)] w-full"
                    placement="top"
                  />
                </div>
              </div>

              {enrichmentProgress.active && (
                <div className="mt-4 p-3.5 bg-[var(--glass-bg)] border border-[var(--card-border)] rounded-xl">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5">
                      <Loader2
                        size={13}
                        className="animate-spin text-[var(--primary)]"
                      />
                      {t('profile.enrichment.loading')}
                    </span>
                    <span className="text-xs font-mono font-bold text-[var(--text-muted)] tabular-nums">
                      {enrichmentProgress.current}/
                      {enrichmentProgress.total}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--border-color)]/45 overflow-hidden">
                    <div
                      className="h-full bg-[var(--primary)] rounded-full transition-[width] duration-300"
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
                </div>
              )}
            </section>

            <section className={cardClass}>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  <Smartphone size={15} strokeWidth={2} />
                  <span>{t('profile.application.heading')}</span>
                </h2>
                <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-muted)]">
                  {isStandalone ? copy.installed : copy.browser}
                </span>
              </div>

              <p className="text-sm text-[var(--text-muted)] mb-3">
                {t('profile.application.install.description')}
              </p>

              {!isStandalone ? (
                <>
                  {deferredPrompt ? (
                    <button
                      type="button"
                      onClick={() => void handleInstallClick()}
                      className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-sm font-medium text-[var(--text-main)] flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                    >
                      <Download size={16} strokeWidth={2} />
                      {t('profile.application.install.button')}
                    </button>
                  ) : isIOS ? (
                    <div className="rounded-xl bg-[var(--glass-bg)] border border-[var(--card-border)] p-3.5 text-xs text-[var(--text-muted)]">
                      <p className="font-bold text-[var(--text-main)] mb-1.5">
                        {t('profile.application.ios.title')}
                      </p>
                      <ol className="list-decimal pl-4 space-y-1.5">
                        <li>
                          {t('profile.application.ios.step1.before')}{' '}
                          <Share size={12} className="inline mx-0.5" />{' '}
                          {t('profile.application.ios.step1.after')}
                        </li>
                        <li>
                          {t('profile.application.ios.step2.before')}{' '}
                          <strong className="text-[var(--text-main)]">
                            {t('profile.application.ios.step2.highlight')}
                          </strong>{' '}
                          <Plus size={12} className="inline mx-0.5" />
                          {t('profile.application.ios.step2.after')}
                        </li>
                        <li>{t('profile.application.ios.step3')}</li>
                      </ol>
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--text-muted)]">
                      {t('profile.application.install.note')}
                    </p>
                  )}
                </>
              ) : (
                <div className="rounded-xl bg-[var(--glass-bg)] border border-[var(--card-border)] p-4">
                  <p className="text-sm font-medium text-[var(--text-main)] mb-1 flex items-center gap-2">
                    <BellRing size={15} strokeWidth={2} />
                    {t('profile.notifications.heading')}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mb-3">
                    {t('profile.notifications.description')}
                  </p>

                  {pushStatus === 'granted' ? (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--success-text)]">
                      <Check size={15} />
                      {t('profile.notifications.enabled')}
                    </div>
                  ) : pushStatus === 'denied' ? (
                    <div className="text-xs text-red-400 bg-red-500/10 p-2.5 rounded-lg border border-red-500/25">
                      {t('profile.notifications.denied')}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSubscribePush()}
                      disabled={isPushLoading}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-sm font-medium text-[var(--text-main)] flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                    >
                      {isPushLoading ? (
                        <Loader2
                          className="animate-spin"
                          size={16}
                        />
                      ) : (
                        t('profile.notifications.enable_button')
                      )}
                    </button>
                  )}

                  {pushError && (
                    <p className="text-xs text-red-400 mt-2">
                      {pushError}
                    </p>
                  )}
                </div>
              )}
            </section>

            <section className={cardClass}>
              <h2 className={cardHeaderClass}>
                <User size={15} strokeWidth={2} />
                <span>{copy.account}</span>
              </h2>

              <button
                type="button"
                onClick={() => void onLogout()}
                className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--glass-border)] text-sm font-medium text-[var(--text-main)] flex items-center gap-2 transition-colors active:scale-[0.97]"
              >
                <LogOut size={16} strokeWidth={2} />
                {t('profile.actions.logout')}
              </button>

              <div className="border-t border-[var(--card-border)] pt-4 mt-4">
                <button
                  type="button"
                  onClick={() => void onDelete()}
                  className="w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 -mx-3 rounded-xl text-sm font-medium text-red-500/90 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Trash2 size={16} strokeWidth={2} />
                    {t('profile.actions.delete')}
                  </span>
                  <ChevronRight size={15} />
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};