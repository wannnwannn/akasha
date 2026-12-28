import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Book,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  Clock,
  ExternalLink,
  Film,
  Heart,
  Link2,
  Loader2,
  Minus,
  Pencil,
  PlayCircle,
  Plus,
  Share2,
  Trash2,
  Trophy,
  Tv,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { TMDB_API_KEY, APP_URL } from '../../config/env';
import { copyTextToClipboard } from '../../lib/clipboard';
import type {
  DetailItem,
  LibraryItem,
  LibraryStatus,
} from '../../types/media';
import type { UserData } from '../../types/user';
import { useLang } from '../../contexts/LangContext';
import {
  FORMAT_OPTIONS,
  FREQUENCY_OPTIONS,
  STATUS_OPTIONS,
} from '../../constants/options';
import { WEEK_DAYS } from '../../constants/weekDays';
import { getNormalizedTotal } from '../../utils/progress';
import { revalidateMediaDetails } from '../../services/revalidate';
import { CustomSelect } from '../ui/CustomSelect';
import { TagEditor } from '../ui/TagEditor';

interface DetailModalProps {
  item: DetailItem;
  onClose: () => void;
  trackedItem: LibraryItem | undefined;
  onLibraryUpdate?: (id: string, updates: Partial<LibraryItem>) => void;
  user?: UserData;
  fetchLibrary?: () => void;
  userLibrary?: LibraryItem[];
}

interface StreamingProvider {
  name: string;
  url: string;
  icon: string;
}

interface ReminderInitState {
  type: 'weekly' | 'exact';
  days: string[];
  freq: string;
  exactDate: string;
}

type ProdBadgeKind =
  | 'finished'
  | 'releasing'
  | 'upcoming'
  | 'hiatus'
  | 'cancelled';

interface ProdBadgeInfo {
  kind: ProdBadgeKind;
  labelKey: string;
  bgVar: string;
  textVar: string;
}

const normalizeAndValidateUrl = (
  raw: string
): { valid: boolean; value: string } => {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, value: '' };
  const hasProtocol = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  if (hasProtocol && !/^https?:\/\//i.test(trimmed)) {
    return { valid: false, value: '' };
  }
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { valid: false, value: '' };
    }
    if (
      !url.hostname ||
      (url.hostname !== 'localhost' && !url.hostname.includes('.'))
    ) {
      return { valid: false, value: '' };
    }
    return { valid: true, value: url.toString() };
  } catch {
    return { valid: false, value: '' };
  }
};

const getInitialReminderState = (
  trackedItem: LibraryItem | undefined
): ReminderInitState => {
  if (!trackedItem?.reminder_day) {
    return { type: 'weekly', days: [], freq: '1', exactDate: '' };
  }
  try {
    const parsed = JSON.parse(trackedItem.reminder_day) as {
      date?: string;
      days?: string[];
      frequency?: number;
    };
    if (parsed.date) {
      return {
        type: 'exact',
        days: [],
        freq: '1',
        exactDate: String(parsed.date),
      };
    }
    return {
      type: 'weekly',
      days: Array.isArray(parsed.days) ? parsed.days : [],
      freq: parsed.frequency ? String(parsed.frequency) : '1',
      exactDate: '',
    };
  } catch {
    return {
      type: 'weekly',
      days: [String(trackedItem.reminder_day || '')],
      freq: '1',
      exactDate: '',
    };
  }
};

const getMediaId = (data: DetailItem): string =>
  'media_id' in data ? String(data.media_id) : String(data.id);

const getCover = (data: DetailItem): string | null =>
  'cover' in data ? data.cover : data.cover_url;

const getSource = (data: DetailItem): string => String(data.source || '');
const getType = (data: DetailItem): string => String(data.type || 'movie');

const PROD_BADGE_FINISHED: ProdBadgeInfo = {
  kind: 'finished',
  labelKey: 'prod_finished',
  bgVar: 'var(--badge-finished-bg)',
  textVar: 'var(--badge-finished-text)',
};

const PROD_BADGE_RELEASED: ProdBadgeInfo = {
  kind: 'finished',
  labelKey: 'prod_released',
  bgVar: 'var(--badge-finished-bg)',
  textVar: 'var(--badge-finished-text)',
};

const PROD_BADGE_RELEASING: ProdBadgeInfo = {
  kind: 'releasing',
  labelKey: 'prod_releasing',
  bgVar: 'var(--badge-releasing-bg)',
  textVar: 'var(--badge-releasing-text)',
};

const PROD_BADGE_PRODUCTION: ProdBadgeInfo = {
  kind: 'upcoming',
  labelKey: 'prod_production',
  bgVar: 'var(--badge-upcoming-bg)',
  textVar: 'var(--badge-upcoming-text)',
};

const PROD_BADGE_UPCOMING: ProdBadgeInfo = {
  kind: 'upcoming',
  labelKey: 'prod_upcoming',
  bgVar: 'var(--badge-upcoming-bg)',
  textVar: 'var(--badge-upcoming-text)',
};

const PROD_BADGE_HIATUS: ProdBadgeInfo = {
  kind: 'hiatus',
  labelKey: 'prod_hiatus',
  bgVar: 'var(--badge-hiatus-bg)',
  textVar: 'var(--badge-hiatus-text)',
};

const PROD_BADGE_CANCELLED: ProdBadgeInfo = {
  kind: 'cancelled',
  labelKey: 'prod_cancelled',
  bgVar: 'var(--badge-cancelled-bg)',
  textVar: 'var(--badge-cancelled-text)',
};

const getProdBadgeInfo = (raw?: string): ProdBadgeInfo | null => {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s === 'cancelled' || s === 'canceled') return PROD_BADGE_CANCELLED;
  if (s === 'hiatus') return PROD_BADGE_HIATUS;
  if (s === 'released') return PROD_BADGE_RELEASED;
  if (s === 'finished' || s === 'ended') return PROD_BADGE_FINISHED;
  if (
    s === 'releasing' ||
    s === 'returning series' ||
    s === 'ongoing' ||
    s === 'latest'
  ) {
    return PROD_BADGE_RELEASING;
  }
  if (s === 'in production' || s === 'post production') {
    return PROD_BADGE_PRODUCTION;
  }
  if (
    s === 'not_yet_released' ||
    s === 'planned' ||
    s === 'pilot' ||
    s === 'rumored' ||
    s === 'anons' ||
    s === 'upcoming'
  ) {
    return PROD_BADGE_UPCOMING;
  }
  return null;
};

export const DetailModal = ({
  item,
  onClose,
  trackedItem,
  onLibraryUpdate,
  user,
  fetchLibrary,
  userLibrary = [],
}: DetailModalProps) => {
  const { lang, t } = useLang();

  const [localData, setLocalData] = useState<DetailItem>(item);
  const [isActing, setIsActing] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const [tags, setTags] = useState<string[]>(trackedItem?.tags || []);
  const allUserTags = useMemo(() => {
    const tagSet = new Set<string>();
    userLibrary.forEach((libItem) => {
      if (libItem.tags) libItem.tags.forEach((tag) => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [userLibrary]);

  const [notes, setNotes] = useState(trackedItem?.notes || '');
  const initialNotes = useRef(trackedItem?.notes || '');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced'>(
    'idle'
  );

  const [savedLink, setSavedLink] = useState(trackedItem?.custom_link || '');
  const [draftLink, setDraftLink] = useState(trackedItem?.custom_link || '');
  const [isEditingLink, setIsEditingLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const trackedIdRef = useRef<string | undefined>(trackedItem?.id);

  const [showReminder, setShowReminder] = useState(false);

  const [streamingProviders, setStreamingProviders] = useState<
    StreamingProvider[]
  >([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);

  const initialReminder = useMemo(
    () => getInitialReminderState(trackedItem),
    [trackedItem]
  );

  const [reminderType, setReminderType] = useState<'weekly' | 'exact'>(
    initialReminder.type
  );
  const [reminderDays, setReminderDays] = useState<string[]>(
    initialReminder.days
  );
  const [reminderFreq, setReminderFreq] = useState<string>(
    initialReminder.freq
  );
  const [reminderExactDate, setReminderExactDate] = useState<string>(
    initialReminder.exactDate
  );
  const [reminderTime, setReminderTime] = useState(
    trackedItem?.reminder_time || '18:00'
  );

  const [actionError, setActionError] = useState<string | null>(null);

  const [isEditingCover, setIsEditingCover] = useState(false);
  const [editCoverUrl, setEditCoverUrl] = useState('');

  const [isEditingEpisodes, setIsEditingEpisodes] = useState(false);
  const [episodesInput, setEpisodesInput] = useState('');

  const [isTypeMenuOpen, setIsTypeMenuOpen] = useState(false);
  const typeMenuRef = useRef<HTMLDivElement>(null);

  // === Drag-to-close (mobile) ===
  const sheetRef = useRef<HTMLDivElement>(null);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartY = useRef<number | null>(null);
  const dragStartTime = useRef<number>(0);

  // === Historique (retour Android / geste) ===
  

  const source = getSource(localData);
  const mediaId = getMediaId(localData);
  const type = getType(localData);

  const hasReminder =
    reminderDays.length > 0 || Boolean(reminderExactDate);

  useEffect(() => {
    if (trackedItem?.id !== trackedIdRef.current) {
      trackedIdRef.current = trackedItem?.id;
      const persisted = trackedItem?.custom_link || '';
      setSavedLink(persisted);
      setDraftLink(persisted);
      setIsEditingLink(false);
      setLinkError(null);
    }
  }, [trackedItem?.id, trackedItem?.custom_link]);

  useEffect(() => {
    if (!isTypeMenuOpen) return;
    const handlePointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-type-menu]')) return;
      setIsTypeMenuOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTypeMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('touchstart', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('touchstart', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isTypeMenuOpen]);

  useEffect(() => {
    const fetchProviders = async () => {
      if (!source) return;
      setIsLoadingProviders(true);
      const results: StreamingProvider[] = [];

      try {
        if (source === 'anilist') {
          const numericId = parseInt(mediaId, 10);
          if (!Number.isNaN(numericId)) {
            const query = `query ($id: Int) { Media(id: $id) { externalLinks { site url icon } } }`;
            const res = await fetch('https://graphql.anilist.co', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              body: JSON.stringify({
                query,
                variables: { id: numericId },
              }),
            });
            if (res.ok) {
              const { data } = await res.json();
              const validSites = [
                'Crunchyroll',
                'Netflix',
                'Animation Digital Network',
                'Amazon Prime Video',
                'Disney Plus',
              ];
              data?.Media?.externalLinks?.forEach((link: any) => {
                if (validSites.includes(link.site)) {
                  results.push({
                    name: link.site,
                    url: link.url,
                    icon: link.icon || '',
                  });
                }
              });
            }
          }
        } else if (source === 'tmdb') {
          const tmdbType = type === 'movie' ? 'movie' : 'tv';
          const region = lang === 'fr' ? 'FR' : 'US';
          const res = await fetch(
            `https://api.themoviedb.org/3/${tmdbType}/${mediaId}/watch/providers?api_key=${TMDB_API_KEY}`
          );
          if (res.ok) {
            const data = await res.json();
            const regionData = data.results?.[region];
            const flatrate = regionData?.flatrate || [];
            flatrate.forEach((prov: any) => {
              results.push({
                name: prov.provider_name,
                url: regionData?.link || '#',
                icon: `https://image.tmdb.org/t/p/original${prov.logo_path}`,
              });
            });
          }
        }
        setStreamingProviders(results);
      } catch (e) {
        console.error('Erreur récupération streaming', e);
      } finally {
        setIsLoadingProviders(false);
      }
    };

    void fetchProviders();
  }, [source, mediaId, type, lang]);

  const saveExtras = useCallback(
    async (
      overrides: {
        type?: 'weekly' | 'exact';
        days?: string[];
        freq?: string;
        date?: string;
        time?: string;
        notesStr?: string;
        link?: string;
      } = {}
    ) => {
      if (!trackedItem) return;

      const currentType = overrides.type ?? reminderType;
      const currentDays = overrides.days ?? reminderDays;
      const currentFreq = overrides.freq ?? reminderFreq;
      const currentDate = overrides.date ?? reminderExactDate;
      const currentTime = overrides.time ?? reminderTime;
      const currentNotes = overrides.notesStr ?? notes;
      const currentLink = overrides.link ?? savedLink;

      let reminderDataStr = '';
      if (currentType === 'exact' && currentDate) {
        reminderDataStr = JSON.stringify({ date: currentDate });
      } else if (currentType === 'weekly' && currentDays.length > 0) {
        reminderDataStr = JSON.stringify({
          days: currentDays,
          frequency: parseInt(currentFreq, 10) || 1,
        });
      }

      const updates: Partial<LibraryItem> = {
        notes: currentNotes,
        custom_link: currentLink,
        reminder_day: reminderDataStr || null,
        reminder_time: reminderDataStr ? currentTime : null,
      };

      if (onLibraryUpdate) {
        onLibraryUpdate(trackedItem.id, updates);
      }

      const { error } = await supabase
        .from('user_media')
        .update(updates)
        .match({ id: trackedItem.id });

      if (error) {
        console.error('Erreur saveExtras:', error.message);
        setActionError(error.message);
      }
    },
    [
      trackedItem,
      reminderType,
      reminderDays,
      reminderFreq,
      reminderExactDate,
      reminderTime,
      notes,
      savedLink,
      onLibraryUpdate,
    ]
  );

  useEffect(() => {
    if (notes === initialNotes.current) return;
    setSyncStatus('syncing');
    const timer = window.setTimeout(() => {
      void saveExtras({ notesStr: notes });
      initialNotes.current = notes;
      setSyncStatus('synced');
      window.setTimeout(() => setSyncStatus('idle'), 1500);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [notes, saveExtras]);

  const safeClose = useCallback(() => {
    if (notes !== initialNotes.current) {
      void saveExtras({ notesStr: notes });
    }
    setIsExiting(true);
    window.setTimeout(() => onClose(), 240);
  }, [notes, saveExtras, onClose]);

  // === Gestion historique : push à l'ouverture, pop pour fermer ===
  const safeCloseRef = useRef(safeClose);
  safeCloseRef.current = safeClose;
  const didPushHistory = useRef(false);

  useEffect(() => {
    if (!didPushHistory.current) {
      try {
        window.history.pushState(
          { ...(window.history.state || {}), akashaModal: true },
          ''
        );
        didPushHistory.current = true;
      } catch {}
    }

    const onPopState = () => {
      if (didPushHistory.current) {
        didPushHistory.current = false;
        safeCloseRef.current();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    const originalStyle = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') safeClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = originalStyle;
      window.removeEventListener('keydown', handleKey);
    };
  }, [safeClose]);

  useEffect(() => {
    const revalidate = async () => {
      const fresh = await revalidateMediaDetails(item, lang);
      if (fresh) {
        if (trackedItem?.runtime) delete fresh.runtime;
        if (trackedItem?.total_episodes) delete fresh.total_episodes;
        setLocalData((prev) => ({ ...prev, ...fresh } as DetailItem));
      }
    };
    void revalidate();
  }, [item, trackedItem, lang]);

  const normalizedTotal = getNormalizedTotal(localData);
  const hasEpisodesCount =
    typeof normalizedTotal === 'number' && normalizedTotal > 0;

  const handleAddOrUpdate = async (status: string) => {
    if (!user || !fetchLibrary) return;
    setIsActing(true);
    setActionError(null);

    let progressToSet: number | undefined;
    if (status === 'completed' && normalizedTotal) {
      progressToSet = normalizedTotal;
    }

    if (trackedItem) {
      const updates: Partial<LibraryItem> = {
        status: status as LibraryStatus,
        updated_at: new Date().toISOString(),
      };
      if (progressToSet !== undefined) updates.progress = progressToSet;

      if (onLibraryUpdate) onLibraryUpdate(trackedItem.id, updates);
      const { error } = await supabase
        .from('user_media')
        .update(updates)
        .match({ id: trackedItem.id });
      if (error) {
        setActionError(error.message);
      }
    } else {
      const insertPayload = {
        user_id: user.id,
        media_id: mediaId,
        source,
        title: String(localData.title || ''),
        cover_url: getCover(localData),
        type,
        status,
        progress: progressToSet ?? 0,
        description: String(localData.description || ''),
        year: localData.year ? String(localData.year) : null,
        total_episodes: normalizedTotal ?? null,
        runtime: localData.runtime ?? null,
      };

      const { error } = await supabase
        .from('user_media')
        .insert([insertPayload]);
      if (error) setActionError(error.message);
    }

    await fetchLibrary();
    setIsActing(false);
  };

  const handleRemove = async () => {
    if (!trackedItem || !user) return;
    setIsActing(true);
    setActionError(null);
    try {
      const { error } = await supabase
        .from('user_media')
        .delete()
        .match({ id: trackedItem.id });
      if (error) setActionError(error.message);
      if (fetchLibrary) await fetchLibrary();
      onClose();
    } catch (error) {
      console.error(error);
      setActionError('Erreur suppression');
    } finally {
      setIsActing(false);
    }
  };

  const toggleFavoriteModal = async () => {
    if (!trackedItem) return;
    const newFav = !trackedItem.is_favorite;
    if (onLibraryUpdate) onLibraryUpdate(trackedItem.id, { is_favorite: newFav });
    const { error } = await supabase
      .from('user_media')
      .update({ is_favorite: newFav })
      .match({ id: trackedItem.id });
    if (error) console.error(error.message);
  };

  const handleAddToRanking = async () => {
    if (!trackedItem || !onLibraryUpdate) return;
    const sameTypeItems = userLibrary.filter(
      (i) => i.type === trackedItem.type && typeof i.rating === 'number'
    );
    const maxRank =
      sameTypeItems.length > 0
        ? Math.max(...sameTypeItems.map((i) => i.rating || 0))
        : 0;
    const newRank = maxRank + 1;

    onLibraryUpdate(trackedItem.id, { rating: newRank });
    const { error } = await supabase
      .from('user_media')
      .update({ rating: newRank })
      .match({ id: trackedItem.id });
    if (error) console.error(error.message);
  };

  const handleRemoveFromRanking = async () => {
    if (!trackedItem || !onLibraryUpdate) return;
    onLibraryUpdate(trackedItem.id, { rating: null });
    const { error } = await supabase
      .from('user_media')
      .update({ rating: null })
      .match({ id: trackedItem.id });
    if (error) console.error(error.message);
  };

  const handleShare = async (dataToShare: DetailItem) => {
    setIsSharing(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      const shortCode = Math.random().toString(36).substring(2, 8);
      const { error } = await supabase.from('shared_links').insert([
        {
          id: shortCode,
          media_data: dataToShare,
          user_id: session.user.id,
        },
      ]);
      if (!error) {
        await copyTextToClipboard(`${APP_URL}/s/${shortCode}`);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 1800);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const cancelLinkEdit = () => {
    setDraftLink(savedLink);
    setIsEditingLink(false);
    setLinkError(null);
  };

  const handleSaveLink = async () => {
    const res = normalizeAndValidateUrl(draftLink);
    if (!res.valid) {
      setLinkError(t('lien-invalide'));
      return;
    }
    setLinkError(null);
    const normalized = res.value;
    setSavedLink(normalized);
    setDraftLink(normalized);
    setIsEditingLink(false);
    await saveExtras({ link: normalized });
  };

  const handleDeleteLink = async () => {
    setSavedLink('');
    setDraftLink('');
    setIsEditingLink(false);
    setLinkError(null);
    await saveExtras({ link: '' });
  };

  const handleActivateDefaultReminder = async () => {
    if (reminderType === 'weekly') {
      const todayNum = new Date().getDay();
      const todayDay =
        WEEK_DAYS.find((d) => d.num === todayNum) || WEEK_DAYS[0];
      const newDays = [todayDay.value];
      setReminderDays(newDays);
      await saveExtras({ days: newDays });
    } else {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      setReminderExactDate(dateStr);
      await saveExtras({ date: dateStr });
    }
  };

  const handleSaveCover = async () => {
    const newUrl = editCoverUrl.trim() || null;
    setLocalData((prev) => {
      if ('cover' in prev) return { ...prev, cover: newUrl };
      return { ...prev, cover_url: newUrl };
    });
    if (trackedItem) {
      if (onLibraryUpdate) onLibraryUpdate(trackedItem.id, { cover_url: newUrl });
      const { error } = await supabase
        .from('user_media')
        .update({ cover_url: newUrl })
        .match({ id: trackedItem.id });
      if (error) console.error(error.message);
    }
    setIsEditingCover(false);
  };

  const startEditEpisodes = () => {
    setEpisodesInput(normalizedTotal != null ? String(normalizedTotal) : '');
    setIsEditingEpisodes(true);
  };

  const handleSaveEpisodes = async () => {
    const parsed = parseInt(episodesInput, 10);
    const newVal = Number.isNaN(parsed) || parsed < 0 ? null : parsed;
    setLocalData(
      (prev) =>
        ({
          ...prev,
          total_episodes: newVal,
          totalEpisodes: newVal,
        } as DetailItem)
    );
    if (trackedItem) {
      if (onLibraryUpdate)
        onLibraryUpdate(trackedItem.id, { total_episodes: newVal });
      const { error } = await supabase
        .from('user_media')
        .update({ total_episodes: newVal })
        .match({ id: trackedItem.id });
      if (error) console.error(error.message);
    }
    setIsEditingEpisodes(false);
  };

  const handleTypeChange = async (newType: string) => {
    setLocalData((prev) => ({ ...prev, type: newType as any }));
    setIsTypeMenuOpen(false);
    if (trackedItem) {
      if (onLibraryUpdate) onLibraryUpdate(trackedItem.id, { type: newType });
      const { error } = await supabase
        .from('user_media')
        .update({ type: newType })
        .match({ id: trackedItem.id });
      if (error) console.error(error.message);
    }
  };

  const title = String(localData.title || '');
  const cover = getCover(localData);
  const description = String(
    localData.description || t('aucune-description-disponible')
  );
  const year = String(localData.year || t('annee-inconnue'));
  const genres = localData.genres || [];
  const creator = localData.creator ? String(localData.creator) : null;

  const progressPct = trackedItem?.total_episodes
    ? Math.min(
        100,
        Math.max(
          0,
          (trackedItem.progress / trackedItem.total_episodes) * 100
        )
      )
    : 0;

  const prodInfo = getProdBadgeInfo(localData.prod_status);
  const isMovieFormat = type === 'movie';
  const episodeUnit =
    type === 'book'
      ? t('pages_short')
      : type === 'manga' || type === 'webtoon'
      ? t('chapters_short')
      : t('episodes_short');
  const showCountSuffix = !isMovieFormat && hasEpisodesCount;
  const hasBadge = Boolean(prodInfo);
  const prodBadgeLabel = prodInfo ? t(prodInfo.labelKey) : null;

  const formatLabelFor = (fmt: string): string => {
    switch (fmt) {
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
        return fmt;
    }
  };

  const renderFormatIcon = (fmt: string) => {
    if (fmt === 'tv') {
      return <Tv size={12} className="text-[var(--format-tv)] shrink-0" />;
    }
    if (fmt === 'movie') {
      return <Film size={12} className="text-[var(--format-movie)] shrink-0" />;
    }
    if (fmt === 'anime') {
      return (
        <PlayCircle size={12} className="text-[var(--format-anime)] shrink-0" />
      );
    }
    if (fmt === 'book') {
      return <Book size={12} className="text-[var(--format-book)] shrink-0" />;
    }
    if (fmt === 'manga' || fmt === 'webtoon') {
      return (
        <BookOpen size={12} className="text-[var(--format-manga)] shrink-0" />
      );
    }
    return (
      <BookOpen size={12} className="text-[var(--format-default)] shrink-0" />
    );
  };

  const openTrailer = () =>
    window.open(
      `https://www.google.com/search?q=${encodeURIComponent(
        title + ' trailer'
      )}`,
      '_blank'
    );

  const openReleaseDate = () =>
    window.open(
      `https://www.google.com/search?q=${encodeURIComponent(
        title + ' date de sortie'
      )}`,
      '_blank'
    );

  const renderBadge = () => {
    if (!prodInfo || !prodBadgeLabel) return null;
    return (
      <span
        className="inline-flex items-center gap-1.5 normal-case rounded-none px-2.5 py-1 text-xs font-medium leading-none mb-2.5"
        style={{
          backgroundColor: prodInfo.bgVar,
          color: prodInfo.textVar,
        }}
      >
        {prodBadgeLabel}
        {showCountSuffix && (
          <>
            <span>·</span>
            <span>
              {normalizedTotal ?? '?'} {episodeUnit}
            </span>
          </>
        )}
      </span>
    );
  };

  const renderTitle = (variant: 'mobile' | 'desktop') => (
    <h2
      className={`font-bold text-[var(--text-main)] tracking-tight leading-tight break-words ${
        variant === 'mobile' ? 'text-base' : 'text-2xl'
      }`}
    >
      {title}
    </h2>
  );

  const renderAuthor = () =>
    creator ? (
      <p className="text-sm">
        <span className="text-[var(--text-muted)]">{t('par')} </span>
        <span className="text-[var(--text-main)] font-medium hover:text-[var(--primary)] hover:underline transition-colors">
          {creator}
        </span>
      </p>
    ) : null;

  const renderGenres = () =>
    genres.length > 0 ? (
      <div className="flex flex-wrap gap-1.5">
        {genres.map((g) => (
          <span
            key={String(g)}
            className="rounded-none px-2.5 py-1 text-xs font-medium not-italic normal-case bg-[var(--glass-bg)] text-[var(--text-main)]/85 border border-[var(--card-border)]"
          >
            {String(g)}
          </span>
        ))}
      </div>
    ) : null;

  const renderProviders = () => {
    if (isLoadingProviders && streamingProviders.length === 0) return null;
    if (streamingProviders.length === 0) return null;
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-[var(--text-muted)]">
          {t('disponible-sur')}
        </span>
        <div className="flex items-center gap-1.5">
          {streamingProviders.slice(0, 4).map((prov, i) => (
            <a
              key={`${prov.name}-${i}`}
              href={prov.url}
              target="_blank"
              rel="noopener noreferrer"
              title={prov.name}
              className="w-5 h-5 rounded-md overflow-hidden bg-[var(--glass-bg)] border border-[var(--card-border)] shrink-0"
            >
              {prov.icon ? (
                <img
                  src={prov.icon}
                  alt={prov.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="w-full h-full flex items-center justify-center text-[8px] font-bold text-[var(--text-main)]">
                  {prov.name.substring(0, 2).toUpperCase()}
                </span>
              )}
            </a>
          ))}
        </div>
      </div>
    );
  };

  const renderMetaLine = () => (
    <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
      <div className="relative" data-type-menu ref={typeMenuRef}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsTypeMenuOpen((v) => !v);
          }}
          className="flex items-center gap-1.5 hover:text-[var(--primary)] transition-colors"
        >
          {renderFormatIcon(type)}
          <span>{formatLabelFor(type)}</span>
        </button>
        {isTypeMenuOpen && (
          <div className="absolute z-30 left-0 top-full mt-1 w-40 bg-[var(--panel-bg)] border border-[var(--card-border)] rounded-xl shadow-xl py-1">
            {FORMAT_OPTIONS.filter((o) => o.value !== 'all').map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleTypeChange(opt.value);
                }}
                className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors ${
                  type === opt.value
                    ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]'
                    : 'text-[var(--text-main)] hover:bg-[var(--surface-2)]'
                }`}
              >
                {opt.label ?? (opt.labelKey ? t(opt.labelKey) : opt.value)}
              </button>
            ))}
          </div>
        )}
      </div>
      <span>·</span>
      <span>{year}</span>
      <span>·</span>
      <span>{source.toUpperCase()}</span>
      {!hasBadge && showCountSuffix && (
        <>
          <span>·</span>
          <span>
            {normalizedTotal ?? '?'} {episodeUnit}
          </span>
        </>
      )}
    </div>
  );

  const renderActionButtons = (variant: 'row' | 'column') => {
    if (variant === 'row') {
      const labeledBtnClass =
        'h-10 w-full px-3.5 rounded-lg bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-main)]/90 text-sm font-medium flex items-center justify-start gap-2.5 transition-colors active:scale-[0.98]';
      return (
        <div className="flex flex-col gap-2 w-full">
          <button
            type="button"
            onClick={openTrailer}
            className={labeledBtnClass}
            aria-label={t('bande-annonce')}
            title={t('bande-annonce')}
          >
            <PlayCircle size={15} />
            <span>{t('bande-annonce')}</span>
          </button>
          <button
            type="button"
            onClick={openReleaseDate}
            className={labeledBtnClass}
            aria-label={t('date-de-sortie')}
            title={t('date-de-sortie')}
          >
            <CalendarIcon size={15} />
            <span>{t('date-de-sortie')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare(localData)}
            disabled={isSharing}
            className={labeledBtnClass}
            aria-label={t('partager')}
            title={t('partager')}
          >
            {isSharing ? (
              <Loader2 size={14} className="animate-spin" />
            ) : shareCopied ? (
              <Check size={14} className="text-[var(--success-text)]" />
            ) : (
              <Share2 size={15} />
            )}
            <span>
              {shareCopied ? t('lien-copie') : t('partager')}
            </span>
          </button>
        </div>
      );
    }

    const iconBtnClass =
      'w-9 h-9 rounded-lg bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors flex items-center justify-center active:scale-[0.94]';

    return (
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={openTrailer}
          className={iconBtnClass}
          aria-label={t('bande-annonce')}
          title={t('bande-annonce')}
        >
          <PlayCircle size={15} />
        </button>
        <button
          type="button"
          onClick={openReleaseDate}
          className={iconBtnClass}
          aria-label={t('date-de-sortie')}
          title={t('date-de-sortie')}
        >
          <CalendarIcon size={15} />
        </button>
        <button
          type="button"
          onClick={() => void handleShare(localData)}
          disabled={isSharing}
          className={iconBtnClass}
          aria-label={t('partager')}
          title={t('partager')}
        >
          {isSharing ? (
            <Loader2 size={14} className="animate-spin" />
          ) : shareCopied ? (
            <Check size={14} className="text-[var(--success-text)]" />
          ) : (
            <Share2 size={15} />
          )}
        </button>
      </div>
    );
  };

  const renderDescription = () => (
    <div>
      <p
        className={`text-sm text-[var(--text-muted)] leading-relaxed ${
          !showFullDesc ? 'line-clamp-3' : ''
        }`}
      >
        {description}
      </p>
      {description.length > 180 && (
        <button
          type="button"
          onClick={() => setShowFullDesc((v) => !v)}
          className="text-xs font-medium text-[var(--primary-text)] hover:underline mt-1.5"
        >
          {showFullDesc ? t('voir-moins-court') : t('voir-plus-court')}
        </button>
      )}
    </div>
  );

  const renderBellButton = () => (
    <button
      type="button"
      onClick={() => setShowReminder((v) => !v)}
      aria-label={t('configurer-un-rappel')}
      title={t('configurer-un-rappel')}
      className={`h-11 w-11 shrink-0 rounded-xl border flex items-center justify-center transition-colors active:scale-[0.94] ${
        showReminder || hasReminder
          ? 'border-[var(--accent-reminder-border)] bg-[var(--accent-reminder-soft)] text-[var(--accent-reminder-text)]'
          : 'border-[var(--card-border)] bg-[var(--glass-bg)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--glass-bg-hover)]'
      }`}
    >
      <Bell size={16} />
    </button>
  );

  const renderReminderPanel = (itemTracked: LibraryItem) => {
    if (!showReminder) return null;
    return (
      <div className="mt-3 bg-[var(--accent-reminder-soft)] border border-[var(--accent-reminder-border)] rounded-xl p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-[var(--accent-reminder-text)] flex items-center gap-1.5">
            <Bell size={15} strokeWidth={2} />
            {t('rappel')}
          </p>
          <div className="flex bg-[var(--glass-bg)] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => {
                setReminderType('weekly');
                void saveExtras({ type: 'weekly' });
              }}
              className={`text-xs font-semibold px-3 py-1.5 rounded-md transition-colors ${
                reminderType === 'weekly'
                  ? 'bg-[var(--accent-reminder)] text-[var(--accent-reminder-fg)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {t('hebdomadaire')}
            </button>
            <button
              type="button"
              onClick={() => {
                setReminderType('exact');
                void saveExtras({ type: 'exact' });
              }}
              className={`text-xs font-semibold px-3 py-1.5 rounded-md transition-colors ${
                reminderType === 'exact'
                  ? 'bg-[var(--accent-reminder)] text-[var(--accent-reminder-fg)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {t('date-precise')}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3.5">
          {reminderType === 'weekly' ? (
            <>
              <div className="flex items-center gap-2">
                {WEEK_DAYS.map((day, idx) => {
                  const isSelected = reminderDays.includes(day.value);
                  return (
                    <button
                      key={`${day.value}-${idx}`}
                      type="button"
                      onClick={() => {
                        const newDays = isSelected
                          ? reminderDays.filter((d) => d !== day.value)
                          : [...reminderDays, day.value];
                        setReminderDays(newDays);
                        void saveExtras({ days: newDays });
                      }}
                      className={`w-9 h-9 rounded-full text-xs font-semibold tabular-nums flex items-center justify-center transition-all ${
                        isSelected
                          ? 'bg-[var(--accent-reminder)] text-[var(--accent-reminder-fg)]'
                          : 'bg-[var(--glass-bg)] text-[var(--text-muted)] hover:bg-[var(--glass-bg-hover)]'
                      }`}
                    >
                      {t(day.labelKey)}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="w-auto min-w-[175px] h-10">
                  <CustomSelect
                    value={reminderFreq}
                    onChange={(val) => {
                      setReminderFreq(val);
                      void saveExtras({ freq: val });
                    }}
                    options={[...FREQUENCY_OPTIONS]}
                    placement="top"
                    className="!h-10 !bg-[var(--panel-bg)]/80 !border-[var(--card-border)] !rounded-lg !px-3 !text-sm"
                  />
                </div>

                <div className="relative w-[110px] h-10 shrink-0">
                  <Clock
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                  />
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    onBlur={() => void saveExtras()}
                    className="w-full h-10 bg-[var(--panel-bg)]/80 border border-[var(--card-border)] text-[var(--text-main)] text-sm tabular-nums rounded-lg pl-9 pr-2 outline-none focus:border-[var(--accent-reminder)] [color-scheme:light] dark:[color-scheme:dark] [&::-webkit-calendar-picker-indicator]:hidden"
                  />
                </div>

                {hasReminder ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setReminderDays([]);
                      setReminderExactDate('');
                      const { error } = await supabase
                        .from('user_media')
                        .update({
                          reminder_day: null,
                          reminder_time: null,
                        })
                        .match({ id: itemTracked.id });
                      if (error) console.error(error.message);
                      if (onLibraryUpdate) {
                        onLibraryUpdate(itemTracked.id, {
                          reminder_day: null,
                          reminder_time: null,
                        });
                      }
                      setShowReminder(false);
                    }}
                    className="ml-auto text-xs font-medium text-[var(--text-muted)] hover:text-rose-500 flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-rose-500/10 transition-colors"
                  >
                    <BellOff size={13} /> {t('desactiver')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleActivateDefaultReminder()}
                    className="ml-auto text-xs font-medium text-[var(--accent-reminder-text)] hover:underline flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[var(--accent-reminder-soft)] transition-colors"
                  >
                    <BellRing size={13} /> {t('activer')}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[170px] h-10">
                <CalendarIcon
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  type="date"
                  value={reminderExactDate}
                  onChange={(e) => setReminderExactDate(e.target.value)}
                  onBlur={() => void saveExtras()}
                  className="w-full h-10 bg-[var(--panel-bg)]/80 border border-[var(--card-border)] text-[var(--text-main)] text-sm tabular-nums rounded-lg pl-9 pr-2 outline-none focus:border-[var(--accent-reminder)] [color-scheme:light] dark:[color-scheme:dark] [&::-webkit-calendar-picker-indicator]:hidden"
                />
              </div>

              <div className="relative w-[110px] h-10 shrink-0">
                <Clock
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  onBlur={() => void saveExtras()}
                  className="w-full h-10 bg-[var(--panel-bg)]/80 border border-[var(--card-border)] text-[var(--text-main)] text-sm tabular-nums rounded-lg pl-9 pr-2 outline-none focus:border-[var(--accent-reminder)] [color-scheme:light] dark:[color-scheme:dark] [&::-webkit-calendar-picker-indicator]:hidden"
                />
              </div>

              {hasReminder ? (
                <button
                  type="button"
                  onClick={async () => {
                    setReminderDays([]);
                    setReminderExactDate('');
                    const { error } = await supabase
                      .from('user_media')
                      .update({
                        reminder_day: null,
                        reminder_time: null,
                      })
                      .match({ id: itemTracked.id });
                    if (error) console.error(error.message);
                    if (onLibraryUpdate) {
                      onLibraryUpdate(itemTracked.id, {
                        reminder_day: null,
                        reminder_time: null,
                      });
                    }
                    setShowReminder(false);
                  }}
                  className="ml-auto text-xs font-medium text-[var(--text-muted)] hover:text-rose-500 flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-rose-500/10 transition-colors"
                >
                  <BellOff size={13} /> {t('desactiver')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleActivateDefaultReminder()}
                  className="ml-auto text-xs font-medium text-[var(--accent-reminder-text)] hover:underline flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[var(--accent-reminder-soft)] transition-colors"
                >
                  <BellRing size={13} /> {t('activer')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderLinkBlock = (itemTracked: LibraryItem) => {
    const hasSavedLink = savedLink.trim().length > 0;
    const isEditMode = !hasSavedLink || isEditingLink;
    const linkLabel = hasSavedLink ? t('lien') : t('ajouter-un-lien');
    const draftCheck = normalizeAndValidateUrl(draftLink);
    const safeSavedHref = savedLink.startsWith('http')
      ? savedLink
      : `https://${savedLink}`;

    return (
      <div>
        <p className="text-xs font-medium text-[var(--text-muted)] mb-2">
          {linkLabel}
        </p>

        {isEditMode ? (
          <>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 h-11 flex items-center gap-2 px-3.5 bg-[var(--glass-bg)] border border-[var(--card-border)] rounded-xl focus-within:border-[var(--primary)]/60 transition-colors">
                <Link2 size={14} className="text-[var(--text-muted)] shrink-0" />
                <input
                  ref={linkInputRef}
                  autoFocus={isEditingLink}
                  type="text"
                  placeholder="https://..."
                  value={draftLink}
                  onChange={(e) => {
                    setDraftLink(e.target.value);
                    if (linkError) setLinkError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveLink();
                    } else if (e.key === 'Escape' && hasSavedLink) {
                      e.preventDefault();
                      cancelLinkEdit();
                    }
                  }}
                  onBlur={() => {
                    if (
                      draftLink.trim().length > 0 &&
                      !normalizeAndValidateUrl(draftLink).valid
                    ) {
                      setLinkError(t('lien-invalide'));
                    }
                  }}
                  className="w-full bg-transparent text-sm text-[var(--text-main)] outline-none placeholder:text-[var(--text-muted)]"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleSaveLink()}
                disabled={!draftCheck.valid}
                aria-label={t('enregistrer')}
                title={t('enregistrer')}
                className="h-11 w-11 shrink-0 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] flex items-center justify-center disabled:opacity-40 disabled:pointer-events-none transition-colors active:scale-[0.94]"
              >
                <Check size={16} />
              </button>

              {hasSavedLink && (
                <button
                  type="button"
                  onClick={cancelLinkEdit}
                  aria-label={t('annuler')}
                  title={t('annuler')}
                  className="h-11 w-11 shrink-0 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors active:scale-[0.94]"
                >
                  <X size={16} />
                </button>
              )}

              {renderBellButton()}
            </div>

            {linkError && (
              <p className="text-xs text-rose-400 mt-1.5">{linkError}</p>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2">
            <a
              href={safeSavedHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.97]"
            >
              <ExternalLink size={16} className="shrink-0" />
              <span className="sm:hidden">{t('ouvrir-court')}</span>
              <span className="hidden sm:inline truncate">
                {t('ouvrir-le-lien')}
              </span>
            </a>

            <button
              type="button"
              onClick={() => {
                setDraftLink(savedLink);
                setIsEditingLink(true);
                setLinkError(null);
                window.setTimeout(() => linkInputRef.current?.focus(), 0);
              }}
              aria-label={t('modifier-le-lien')}
              title={t('modifier-le-lien')}
              className="h-11 w-11 shrink-0 rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors active:scale-[0.94]"
            >
              <Pencil size={16} />
            </button>

            <button
              type="button"
              onClick={() => void handleDeleteLink()}
              aria-label={t('supprimer-le-lien')}
              title={t('supprimer-le-lien')}
              className="h-11 w-11 shrink-0 rounded-xl bg-[var(--glass-bg)] hover:bg-rose-500/12 border border-[var(--card-border)] hover:border-rose-500/30 text-[var(--text-muted)] hover:text-rose-500 flex items-center justify-center transition-colors active:scale-[0.94]"
            >
              <Trash2 size={16} />
            </button>

            {renderBellButton()}
          </div>
        )}

        {renderReminderPanel(itemTracked)}
      </div>
    );
  };

  const renderTagsBlock = (itemTracked: LibraryItem) => (
    <div>
      <p className="text-xs font-medium text-[var(--text-muted)] mb-2">
        {t('tags-et-listes')}
      </p>
      <TagEditor
        currentTags={tags}
        allTags={allUserTags}
        onTagsChange={async (newTags) => {
          setTags(newTags);
          if (onLibraryUpdate) {
            onLibraryUpdate(itemTracked.id, { tags: newTags });
          }
          const { error } = await supabase
            .from('user_media')
            .update({ tags: newTags })
            .match({ id: itemTracked.id });
          if (error) console.error(error.message);
        }}
      />
    </div>
  );

  const renderNotesBlock = () => (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          {t('notes')}
        </p>
        <div className="flex items-center gap-1 text-[10px] font-bold h-4">
          {syncStatus === 'syncing' && (
            <>
              <Loader2
                size={11}
                className="animate-spin text-[var(--primary)]"
              />
              <span className="text-[var(--primary-text)]">
                {t('enregistrement')}
              </span>
            </>
          )}
          {syncStatus === 'synced' && (
            <>
              <Check size={11} className="text-[var(--success-text)]" />
              <span className="text-[var(--success-text)]">
                {t('sauvegarde')}
              </span>
            </>
          )}
        </div>
      </div>
      <textarea
        placeholder={t('bloc-note-enregistre-automatiquement')}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="w-full bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-main)] text-sm leading-relaxed rounded-xl px-4 py-3 min-h-[104px] focus:outline-none focus:border-[var(--primary)]/60 transition-colors resize-none placeholder:text-[var(--text-muted)] custom-scrollbar"
      />
    </div>
  );

  const renderProgressBar = () => {
    if (!trackedItem) return null;
    return (
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-[var(--border-color)]/35 overflow-hidden">
        <div
          className="h-full bg-[var(--primary)] transition-[width] duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    );
  };

  const renderDeleteConfirm = (compact: boolean, itemTracked: LibraryItem) => (
    <div
      className={`flex items-center justify-between gap-3 ${
        compact ? 'flex-1 min-w-0' : 'flex-1'
      } h-10 px-3 bg-[var(--glass-bg)] border border-[var(--danger)]/40 rounded-xl`}
    >
      <span className="text-sm font-medium text-[var(--text-main)] truncate">
        {t('etes-vous-sur')}
      </span>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(false)}
          className="px-3 py-1 rounded-lg text-[11px] font-bold bg-[var(--surface-2)] text-[var(--text-main)] border border-[var(--card-border)] hover:bg-[var(--surface-3)] transition-colors active:scale-[0.97]"
        >
          {t('non')}
        </button>
        <button
          type="button"
          onClick={() => {
            setShowDeleteConfirm(false);
            void handleRemove();
          }}
          className="px-3 py-1 rounded-lg text-[11px] font-bold bg-[var(--danger)] text-white hover:opacity-90 transition-colors active:scale-[0.97]"
        >
          {t('oui')}
        </button>
      </div>
      <span className="sr-only">{itemTracked.id}</span>
    </div>
  );

  const renderCounter = (
    itemTracked: LibraryItem,
    variant: 'mobile' | 'desktop'
  ) => {
    const sizeCls = variant === 'mobile' ? 'h-11 px-3.5' : 'h-10 px-3.5';
    if (isEditingEpisodes) {
      return (
        <span
          className={`${sizeCls} flex items-center justify-center gap-0.5 rounded-lg bg-[var(--glass-bg)] border border-[var(--primary)]/60 text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 text-[var(--text-main)]`}
        >
          <span>{itemTracked.progress}</span>
          <span className="text-[var(--text-muted)]">/</span>
          <input
            autoFocus
            type="number"
            min="0"
            value={episodesInput}
            onChange={(e) => setEpisodesInput(e.target.value)}
            onBlur={() => void handleSaveEpisodes()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSaveEpisodes();
              }
              if (e.key === 'Escape') {
                setIsEditingEpisodes(false);
              }
            }}
            className="w-12 h-6 bg-[var(--panel-bg)] border border-[var(--card-border)] rounded px-1 text-sm text-[var(--text-main)] outline-none text-center tabular-nums"
          />
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          startEditEpisodes();
        }}
        className={`${sizeCls} flex items-center justify-center gap-0.5 rounded-lg bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 text-[var(--text-main)] transition-colors active:scale-[0.97]`}
        aria-label={t('modifier-le-total-episodes')}
        title={t('modifier-le-total-episodes')}
      >
        <span>{itemTracked.progress}</span>
        <span className="text-[var(--text-muted)]">/</span>
        <span className="underline decoration-dotted decoration-[var(--text-muted)]/50 underline-offset-2">
          {itemTracked.total_episodes ?? '?'}
        </span>
      </button>
    );
  };

  const renderMinusButton = (
    itemTracked: LibraryItem,
    variant: 'mobile' | 'desktop'
  ) => {
    const disabled = itemTracked.progress <= 0;
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={async () => {
          const nextP = Math.max(0, itemTracked.progress - 1);
          const updates = {
            progress: nextP,
            updated_at: new Date().toISOString(),
          };
          if (onLibraryUpdate) onLibraryUpdate(itemTracked.id, updates);
          const { error } = await supabase
            .from('user_media')
            .update(updates)
            .match({ id: itemTracked.id });
          if (error) console.error(error.message);
        }}
        aria-label="-1"
        className={`${
          variant === 'mobile' ? 'flex-1 h-11' : 'h-10 w-10'
        } flex items-center justify-center rounded-xl bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-main)] disabled:opacity-35 transition-colors active:scale-[0.97]`}
      >
        <Minus size={16} strokeWidth={2.5} />
      </button>
    );
  };

  const renderPlusButton = (
    itemTracked: LibraryItem,
    variant: 'mobile' | 'desktop'
  ) => {
    const disabled =
      itemTracked.total_episodes !== null &&
      itemTracked.progress >= itemTracked.total_episodes;
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={async () => {
          const nextP = itemTracked.progress + 1;
          if (
            itemTracked.total_episodes &&
            nextP > itemTracked.total_episodes
          ) {
            return;
          }
          const updates: Partial<LibraryItem> = {
            progress: nextP,
            updated_at: new Date().toISOString(),
          };
          if (
            itemTracked.total_episodes &&
            nextP === itemTracked.total_episodes
          ) {
            updates.status = 'completed';
          }
          if (onLibraryUpdate) onLibraryUpdate(itemTracked.id, updates);
          const { error } = await supabase
            .from('user_media')
            .update(updates)
            .match({ id: itemTracked.id });
          if (error) console.error(error.message);
        }}
        aria-label="+1"
        className={`${
          variant === 'mobile' ? 'flex-[1.35] h-11' : 'h-10 min-w-[96px]'
        } flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] font-semibold disabled:opacity-35 transition-all active:scale-[0.97]`}
      >
        <Plus size={16} strokeWidth={2.5} />
      </button>
    );
  };

  const renderStatusSelect = (
    itemTracked: LibraryItem,
    variant: 'mobile' | 'desktop'
  ) => (
    <div
      className={
        variant === 'mobile'
          ? 'flex-1 min-w-0 h-11'
          : 'h-10 min-w-[148px] max-w-[190px] w-auto'
      }
    >
      <CustomSelect
        placement="top"
        value={String(itemTracked.status)}
        onChange={(val) => void handleAddOrUpdate(val)}
        options={STATUS_OPTIONS.filter((o) => o.value !== '')}
        className={
          variant === 'mobile'
            ? '!h-11 !bg-[var(--glass-bg)] !border-[var(--card-border)] !rounded-xl !px-3.5'
            : '!h-10 !bg-[var(--glass-bg)] !border-[var(--card-border)] !rounded-xl !px-3.5'
        }
      />
    </div>
  );

  const renderIconButton = (
    variant: 'mobile' | 'desktop',
    opts: {
      label: string;
      onClick: () => void;
      active?: boolean;
      danger?: boolean;
      children: ReactNode;
    }
  ) => {
    const size = variant === 'mobile' ? 'h-11 w-11' : 'h-10 w-10';
    const base = `${size} shrink-0 rounded-xl flex items-center justify-center transition-colors active:scale-[0.94]`;

    if (opts.danger) {
      return (
        <button
          type="button"
          onClick={opts.onClick}
          aria-label={opts.label}
          title={opts.label}
          className={`${base} bg-[var(--glass-bg)] border border-[var(--card-border)] text-rose-500/85 hover:bg-rose-500/10 hover:text-rose-500`}
        >
          {opts.children}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={opts.onClick}
        aria-label={opts.label}
        title={opts.label}
        className={`${base} border ${
          opts.active
            ? 'border-[var(--primary-border)] bg-[var(--primary-soft)] text-[var(--primary-text)]'
            : 'border-[var(--card-border)] bg-[var(--glass-bg)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--glass-bg-hover)]'
        }`}
      >
        {opts.children}
      </button>
    );
  };

  const renderFooter = (variant: 'mobile' | 'desktop') => {
    if (!trackedItem) {
      return (
        <div
          className={`shrink-0 bg-[var(--panel-bg)] ${
            variant === 'mobile'
              ? 'px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]'
              : 'px-6 py-4'
          }`}
        >
          {isActing ? (
            <div className="flex justify-center py-2.5">
              <Loader2 className="animate-spin text-[var(--primary)]" size={18} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleAddOrUpdate('watching')}
              className={`${
                variant === 'mobile' ? 'w-full' : 'min-w-[220px] ml-auto block'
              } h-11 px-6 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] font-semibold text-sm transition-all active:scale-[0.97]`}
            >
              {t('ajouter-a-ma-liste')}
            </button>
          )}
        </div>
      );
    }

    const itemTracked: LibraryItem = trackedItem;
    const isRanked = itemTracked.rating !== null;
    const isFav = Boolean(itemTracked.is_favorite);

    if (variant === 'desktop') {
      return (
        <div className="relative shrink-0 bg-[var(--panel-bg)]">
          {renderProgressBar()}
          <div className="flex items-center justify-between gap-4 px-6 pt-4 pb-4">
            {!showDeleteConfirm ? (
              <div className="flex items-center gap-2">
                {renderStatusSelect(itemTracked, 'desktop')}
                {renderIconButton('desktop', {
                  label: isRanked
                    ? t('retirer-du-classement')
                    : t('ajouter-au-classement'),
                  active: isRanked,
                  onClick: isRanked
                    ? () => void handleRemoveFromRanking()
                    : () => void handleAddToRanking(),
                  children: (
                    <Trophy
                      size={15}
                      className={
                        isRanked ? 'fill-[var(--primary-text)]' : ''
                      }
                    />
                  ),
                })}
                {renderIconButton('desktop', {
                  label: t('favori'),
                  active: isFav,
                  onClick: () => void toggleFavoriteModal(),
                  children: (
                    <Heart
                      size={15}
                      className={isFav ? 'fill-[var(--primary-text)]' : ''}
                    />
                  ),
                })}
                {renderIconButton('desktop', {
                  label: t('supprimer-de-la-liste'),
                  danger: true,
                  onClick: () => setShowDeleteConfirm(true),
                  children: <Trash2 size={15} />,
                })}
              </div>
            ) : (
              renderDeleteConfirm(false, itemTracked)
            )}

            <div className="flex items-center gap-2 shrink-0">
              {renderCounter(itemTracked, 'desktop')}
              {renderMinusButton(itemTracked, 'desktop')}
              {renderPlusButton(itemTracked, 'desktop')}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="relative shrink-0 bg-[var(--panel-bg)]">
        {renderProgressBar()}
        <div className="pt-3 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-2.5">
          <div className="flex items-center gap-2">
            {renderCounter(itemTracked, 'mobile')}
            {renderMinusButton(itemTracked, 'mobile')}
            {renderPlusButton(itemTracked, 'mobile')}
          </div>

          {!showDeleteConfirm ? (
            <div className="flex items-center gap-2">
              {renderStatusSelect(itemTracked, 'mobile')}
              {renderIconButton('mobile', {
                label: isRanked
                  ? t('retirer-du-classement')
                  : t('ajouter-au-classement'),
                active: isRanked,
                onClick: isRanked
                  ? () => void handleRemoveFromRanking()
                  : () => void handleAddToRanking(),
                children: (
                  <Trophy
                    size={15}
                    className={isRanked ? 'fill-[var(--primary-text)]' : ''}
                  />
                ),
              })}
              {renderIconButton('mobile', {
                label: t('favori'),
                active: isFav,
                onClick: () => void toggleFavoriteModal(),
                children: (
                  <Heart
                    size={15}
                    className={isFav ? 'fill-[var(--primary-text)]' : ''}
                  />
                ),
              })}
              {renderIconButton('mobile', {
                label: t('supprimer-de-la-liste'),
                danger: true,
                onClick: () => setShowDeleteConfirm(true),
                children: <Trash2 size={15} />,
              })}
            </div>
          ) : (
            renderDeleteConfirm(true, itemTracked)
          )}
        </div>
      </div>
    );
  };

  const renderPoster = (
    size: 'mobile' | 'desktop-preview' | 'desktop-tracked'
  ) => {
    const cls =
      size === 'mobile'
        ? 'w-[116px]'
        : size === 'desktop-preview'
        ? 'w-full max-w-[192px]'
        : 'w-full';
    return (
      <div
        className={`${cls} aspect-[2/3] rounded-xl overflow-hidden bg-[var(--surface-3)] border border-[var(--card-border)] shrink-0 relative group`}
      >
        {isEditingCover ? (
          <div className="absolute inset-0 bg-[var(--panel-bg)]/95 p-2 flex flex-col gap-2 z-20">
            <textarea
              autoFocus
              value={editCoverUrl}
              onChange={(e) => setEditCoverUrl(e.target.value)}
              placeholder="https://..."
              className="w-full flex-1 bg-[var(--glass-bg)] border border-[var(--card-border)] rounded-lg p-2 text-xs text-[var(--text-main)] outline-none resize-none"
            />
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setIsEditingCover(false)}
                className="flex-1 h-8 rounded-lg bg-[var(--glass-bg)] border border-[var(--card-border)] text-xs font-medium text-[var(--text-main)]"
              >
                {t('annuler')}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveCover()}
                className="flex-1 h-8 rounded-lg bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold"
              >
                {t('sauver')}
              </button>
            </div>
          </div>
        ) : (
          <>
            {cover ? (
              <img
                src={String(cover)}
                alt={title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <BookOpen size={32} className="text-[var(--text-faint)]" />
              </div>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditCoverUrl(String(cover || ''));
                setIsEditingCover(true);
              }}
              className="absolute top-2 left-2 z-10 h-7 w-7 rounded-full bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
              aria-label={t('modifier-limage')}
              title={t('modifier-limage')}
            >
              <Pencil size={12} />
            </button>
          </>
        )}
      </div>
    );
  };

  const isTracked = Boolean(trackedItem);

  // === Drag handlers ===
  const onDragStart = (clientY: number) => {
    if (window.innerWidth >= 768) return;
    dragStartY.current = clientY;
    dragStartTime.current = performance.now();
    setIsDragging(true);
  };

  const onDragMove = (clientY: number) => {
    if (dragStartY.current == null) return;
    const delta = clientY - dragStartY.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const onDragEnd = () => {
    if (dragStartY.current == null) return;
    const delta = dragY;
    const elapsed = performance.now() - dragStartTime.current;
    const velocity = elapsed > 0 ? delta / elapsed : 0;

    dragStartY.current = null;
    setIsDragging(false);

    if (delta > 110 || velocity > 0.6) {
      setDragY(window.innerHeight);
      window.setTimeout(() => safeClose(), 180);
    } else {
      setDragY(0);
    }
  };

  const sheetTransform = isDragging
    ? `translateY(${dragY}px)`
    : dragY > 0
    ? `translateY(${dragY}px)`
    : undefined;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-6 transition-opacity duration-200 ${
        isExiting ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundColor: 'var(--modal-backdrop)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
      }}
      onClick={safeClose}
    >
      <div
        ref={sheetRef}
        className={`relative flex flex-col overflow-hidden w-full ${
          isTracked ? 'md:max-w-[960px]' : 'md:max-w-[740px]'
        } rounded-t-3xl md:rounded-2xl max-h-[92dvh] md:max-h-[88vh] ${
          isExiting ? 'animate-modal-out' : 'animate-modal'
        }`}
        style={{
          backgroundColor: 'var(--panel-bg)',
          borderColor: 'var(--card-border)',
          borderWidth: '1px',
          borderStyle: 'solid',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
          transform: sheetTransform,
          transition: isDragging
            ? 'none'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          touchAction: 'none',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Poignée mobile + zone de drag */}
        <div
          className="md:hidden flex justify-center pt-2.5 pb-1 shrink-0 cursor-grab active:cursor-grabbing"
          onTouchStart={(e) => onDragStart(e.touches[0].clientY)}
          onTouchMove={(e) => onDragMove(e.touches[0].clientY)}
          onTouchEnd={onDragEnd}
          onMouseDown={(e) => onDragStart(e.clientY)}
          onMouseMove={(e) => {
            if (dragStartY.current != null) onDragMove(e.clientY);
          }}
          onMouseUp={onDragEnd}
          onMouseLeave={() => {
            if (dragStartY.current != null) onDragEnd();
          }}
        >
          <div className="w-10 h-1 rounded-full bg-[var(--text-muted)]/30" />
        </div>

        <button
          type="button"
          onClick={safeClose}
          aria-label={t('fermer')}
          title={t('fermer')}
          className="absolute top-3 md:top-4 right-3 md:right-4 z-30 h-9 w-9 rounded-full flex items-center justify-center bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors active:scale-[0.94]"
        >
          <X size={16} strokeWidth={2.5} />
        </button>

        <div className="md:hidden flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <div className="flex gap-3.5 px-4 pt-2 pb-4">
            {renderPoster('mobile')}
            <div className="flex-1 min-w-0">
              {renderBadge()}
              {renderTitle('mobile')}
              {renderAuthor() ? (
                <div className="mt-1.5">{renderAuthor()}</div>
              ) : null}

              <div className="flex gap-3 pt-2">
                {renderActionButtons('column')}
                <div className="w-px bg-[var(--card-border)] self-stretch shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  {renderGenres()}
                  {renderProviders()}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 pb-3">{renderMetaLine()}</div>

          <div className="px-4 pb-4">{renderDescription()}</div>

          {trackedItem && (
            <div className="px-4 pb-4 space-y-4">
              {renderLinkBlock(trackedItem)}
              {renderTagsBlock(trackedItem)}
              {renderNotesBlock()}
              {actionError && (
                <div className="p-2.5 bg-rose-500/10 text-rose-400 text-[11px] font-bold rounded-xl border border-rose-500/30">
                  {actionError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="hidden md:flex flex-1 min-h-0 overflow-hidden">
          <div
            className={`${
              isTracked ? 'w-[260px]' : 'w-[192px]'
            } shrink-0 p-6 md:sticky md:top-0 self-start max-h-full overflow-y-auto custom-scrollbar`}
          >
            {renderPoster(isTracked ? 'desktop-tracked' : 'desktop-preview')}

            <div className="mt-4 space-y-3">
              {renderMetaLine()}
              {renderActionButtons('row')}
              {renderProviders()}
            </div>
          </div>

          <div
            aria-hidden="true"
            className="w-px bg-[var(--card-border)] shrink-0"
          />

          <div className="flex-1 min-w-0 p-6 overflow-y-auto custom-scrollbar space-y-4">
            <div>
              {renderBadge()}
              {renderTitle('desktop')}
              {renderAuthor() ? (
                <div className="mt-1.5">{renderAuthor()}</div>
              ) : null}
              {genres.length > 0 ? (
                <div className="mt-2.5">{renderGenres()}</div>
              ) : null}
            </div>

            {renderDescription()}

            {trackedItem && (
              <>
                {renderLinkBlock(trackedItem)}
                {renderTagsBlock(trackedItem)}
                {renderNotesBlock()}
                {actionError && (
                  <div className="p-2.5 bg-rose-500/10 text-rose-400 text-[11px] font-bold rounded-xl border border-rose-500/30">
                    {actionError}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div className="md:hidden">{renderFooter('mobile')}</div>
        <div className="hidden md:block">{renderFooter('desktop')}</div>
      </div>
    </div>
  );
};