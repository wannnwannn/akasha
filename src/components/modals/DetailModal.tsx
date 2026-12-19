import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  Clock,
  Edit2,
  ExternalLink,
  Heart,
  Link as LinkIcon,
  Loader2,
  Minus,
  PlayCircle,
  Plus,
  Share,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { TMDB_API_KEY, APP_URL } from '../../config/env';
import { copyTextToClipboard } from '../../lib/clipboard';
import type {
  DetailItem,
  LibraryItem,
  LibraryStatus,
  MediaItem,
} from '../../types/media';
import type { UserData } from '../../types/user';
import { LangContext } from '../../contexts/LangContext';
import {
  FORMAT_OPTIONS,
  FREQUENCY_OPTIONS,
  STATUS_OPTIONS,
} from '../../constants/options';
import { WEEK_DAYS } from '../../constants/weekDays';
import { getNormalizedTotal } from '../../utils/progress';
import {
  getStatusColorClasses,
  mapStatusToLabel,
} from '../../utils/statusLabel';
import { revalidateMediaDetails } from '../../services/revalidate';
import { CustomSelect } from '../ui/CustomSelect';
import { TypeBadge } from '../ui/TypeBadge';
import { InlineEpisodeEdit } from '../ui/InlineEpisodeEdit';
import { InlineRuntimeEdit } from '../ui/InlineRuntimeEdit';
import { TagEditor } from '../ui/TagEditor';
import { Button } from '../ui/Button';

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

const getMediaId = (data: DetailItem): string => {
  if ('media_id' in data) return String(data.media_id);
  return String(data.id);
};

const getCover = (data: DetailItem): string | null => {
  if ('cover' in data) return data.cover;
  return data.cover_url;
};

const getSource = (data: DetailItem): string => String(data.source || '');
const getType = (data: DetailItem): string => String(data.type || 'movie');

export const DetailModal = ({
  item,
  onClose,
  trackedItem,
  onLibraryUpdate,
  user,
  fetchLibrary,
  userLibrary = [],
}: DetailModalProps) => {
  const { lang, t } = useContext(LangContext);

  const [localData, setLocalData] = useState<DetailItem>(item);
  const [isActing, setIsActing] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const modalContentRef = useRef<HTMLDivElement>(null);
  const wasTracked = useRef(!!trackedItem);

  useEffect(() => {
    if (!wasTracked.current && trackedItem) {
      window.setTimeout(() => {
        modalContentRef.current?.scrollTo({
          top: modalContentRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }, 100);
    }
    wasTracked.current = !!trackedItem;
  }, [trackedItem]);

  const [isEditingCover, setIsEditingCover] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isEditingType, setIsEditingType] = useState(false);
  const [editCoverUrl, setEditCoverUrl] = useState('');

  const [shareCopied, setShareCopied] = useState(false);
  const [shareError, setShareError] = useState(false);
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

  const [customLink, setCustomLink] = useState(trackedItem?.custom_link || '');
  const [isEditingLink, setIsEditingLink] = useState(false);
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

  const source = getSource(localData);
  const mediaId = getMediaId(localData);
  const type = getType(localData);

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
      const currentLink = overrides.link ?? customLink;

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
      customLink,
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
      window.setTimeout(() => setSyncStatus('idle'), 2000);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [notes, saveExtras]);

  const safeClose = useCallback(() => {
    if (notes !== initialNotes.current) {
      void saveExtras({ notesStr: notes });
    }
    setIsExiting(true);
    window.setTimeout(() => {
      onClose();
    }, 300);
  }, [notes, saveExtras, onClose]);

  const onCloseRef = useRef(safeClose);
  useEffect(() => {
    onCloseRef.current = safeClose;
  }, [safeClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, []);

  useEffect(() => {
    const checkAndRevalidate = async () => {
      const freshData = await revalidateMediaDetails(item, lang);
      if (freshData) {
        if (trackedItem && trackedItem.runtime) delete freshData.runtime;
        if (trackedItem && trackedItem.total_episodes) {
          delete freshData.total_episodes;
        }
        setLocalData((prev) => ({ ...prev, ...freshData } as DetailItem));
      }
    };
    void checkAndRevalidate();
  }, [item, trackedItem, lang]);

  const normalizedTotal = getNormalizedTotal(localData);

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
      if (progressToSet !== undefined) {
        updates.progress = progressToSet;
      }

      if (onLibraryUpdate) onLibraryUpdate(trackedItem.id, updates);
      const { error } = await supabase
        .from('user_media')
        .update(updates)
        .match({ id: trackedItem.id });
      if (error) {
        console.error('Erreur update statut:', error.message);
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
      if (error) {
        console.error('Erreur insert user_media:', error.message);
        setActionError(error.message);
      }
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
      if (error) {
        setActionError(error.message);
      }
      if (fetchLibrary) await fetchLibrary();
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

  const handleSaveCover = async () => {
    setIsEditingCover(false);
    const newUrl = editCoverUrl.trim() || null;
    setLocalData((prev): DetailItem => {
      if ('cover' in prev) {
        return { ...prev, cover: newUrl } as MediaItem;
      }
      return { ...prev, cover_url: newUrl } as LibraryItem;
    });
    if (trackedItem) {
      if (onLibraryUpdate) onLibraryUpdate(trackedItem.id, { cover_url: newUrl });
      const { error } = await supabase
        .from('user_media')
        .update({ cover_url: newUrl })
        .match({ id: trackedItem.id });
      if (error) console.error(error.message);
    }
  };

  const generateShortCode = () =>
    Math.random().toString(36).substring(2, 8);

  const handleShare = async (dataToShare: DetailItem) => {
    setIsSharing(true);
    setShareError(false);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setShareError(true);
        window.setTimeout(() => setShareError(false), 2000);
        return;
      }

      const shortCode = generateShortCode();
      const { error } = await supabase.from('shared_links').insert([
        {
          id: shortCode,
          media_data: dataToShare,
          user_id: session.user.id,
        },
      ]);

      if (error) {
        console.error('Supabase a refusé l’insertion :', error.message);
        setShareError(true);
        window.setTimeout(() => setShareError(false), 2000);
        return;
      }

      const shareUrl = `${APP_URL}/s/${shortCode}`;
      const copied = await copyTextToClipboard(shareUrl);
      if (!copied) {
        setShareError(true);
      } else {
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2000);
      }
    } catch (err) {
      console.error('Erreur inattendue :', err);
      setShareError(true);
      window.setTimeout(() => setShareError(false), 2000);
    } finally {
      setIsSharing(false);
    }
  };

  const title = String(localData.title || '');
  const cover = getCover(localData);
  const description = String(
    localData.description || t('description-en-cours-de-chargement')
  );
  const year = String(localData.year || t('annee-inconnue'));
  const prodStatusLabel = mapStatusToLabel(localData.prod_status, t);
  const statusColor = getStatusColorClasses(localData.prod_status);

  const genres = localData.genres || [];

  const handleTypeChange = async (newType: string) => {
    setLocalData(
      (prev) =>
        ({ ...prev, type: newType as MediaItem['type'] } as DetailItem)
    );
    setIsEditingType(false);
    if (trackedItem) {
      if (onLibraryUpdate) onLibraryUpdate(trackedItem.id, { type: newType });
      const { error } = await supabase
        .from('user_media')
        .update({ type: newType })
        .match({ id: trackedItem.id });
      if (error) console.error(error.message);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center mobile-blur-fix p-0 sm:p-6 overflow-hidden transition-opacity duration-300 ${
        isExiting ? 'opacity-0' : 'opacity-100'
      }`}
      onClick={safeClose}
    >
      <div
        className={`bg-[var(--panel-bg)] sm:border border-[var(--border-color)] rounded-t-3xl sm:rounded-3xl w-full max-w-xl shadow-2xl relative mt-auto mb-0 sm:my-auto flex flex-col h-[92dvh] sm:h-auto sm:max-h-[85vh] ${
          isExiting ? 'animate-modal-out' : 'animate-modal'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={safeClose}
          className="absolute top-4 left-4 z-30 bg-[var(--bg-base)]/80 backdrop-blur-md p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors border border-[var(--border-color)] shadow-sm"
        >
          <X size={20} strokeWidth={3} />
        </button>

        <div
          className="flex-1 overflow-y-auto custom-scrollbar p-6 sm:p-8"
          ref={modalContentRef}
        >
          <div className="flex justify-center mb-6 mt-4">
            <div className="w-48 aspect-[2/3] relative rounded-xl overflow-hidden shadow-2xl shadow-black/50 border border-[var(--border-color)] group">
              {isEditingCover ? (
                <div className="absolute inset-0 bg-[var(--panel-bg)] flex flex-col items-center justify-center p-3 z-30">
                  <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase mb-2">
                    {t('url-de-limage')}
                  </label>
                  <textarea
                    autoFocus
                    className="w-full flex-1 bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-main)] text-xs rounded p-2 mb-2 resize-none outline-none focus:border-[var(--primary)] custom-scrollbar"
                    value={editCoverUrl}
                    onChange={(e) => setEditCoverUrl(e.target.value)}
                  />
                  <div className="flex gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingCover(false);
                        setEditCoverUrl(String(cover || ''));
                      }}
                      className="flex-1 bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-red-500 rounded py-1.5 text-xs font-bold transition-colors"
                    >
                      {t('annuler')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveCover()}
                      className="flex-1 bg-[var(--primary)] text-white rounded py-1.5 text-xs font-bold shadow-md"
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
                    <div className="w-full h-full bg-[var(--bg-base)] flex items-center justify-center">
                      <BookOpen size={48} className="text-[var(--text-muted)]" />
                    </div>
                  )}

                  <div
                    className="absolute top-2 left-2 z-20 cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (trackedItem) setIsEditingType((v) => !v);
                    }}
                  >
                    {isEditingType ? (
                      <div
                        className="bg-[var(--bg-base)] rounded shadow-lg p-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <CustomSelect
                          value={type}
                          onChange={(val) => void handleTypeChange(val)}
                          options={FORMAT_OPTIONS.filter(
                            (o) => o.value !== 'all'
                          )}
                          className="w-32 py-1 px-2 text-xs"
                        />
                      </div>
                    ) : (
                      <div
                        title={t('modifier-le-type')}
                        className="group/type relative flex items-center"
                      >
                        <TypeBadge type={type} />
                        {trackedItem && (
                          <div className="absolute -top-1.5 -right-1.5 bg-[var(--bg-base)] text-[var(--text-main)] p-1 rounded-full shadow-md border border-[var(--border-color)] opacity-100 sm:opacity-0 sm:group-hover/type:opacity-100 transition-opacity">
                            <Edit2 size={10} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {source === 'manual' && trackedItem && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditCoverUrl(String(cover || ''));
                        setIsEditingCover(true);
                      }}
                      className="absolute top-2 right-2 bg-black/60 backdrop-blur-md text-white p-2 rounded-full opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity border border-white/20 hover:bg-black/80 shadow-lg"
                      title={t('modifier-limage')}
                    >
                      <Edit2 size={16} />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-black text-[var(--text-main)] mb-3 leading-tight tracking-tight">
              {title}
            </h2>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
              {type !== 'book' && (
                <span
                  className={`text-[10px] uppercase tracking-widest font-black px-2.5 py-1 rounded-md ${statusColor}`}
                >
                  {prodStatusLabel}
                </span>
              )}

              {(normalizedTotal || type !== 'book') && (
                <span className="text-xs font-bold text-[var(--text-main)] bg-[var(--bg-base)] px-3 py-1 rounded-md flex items-center gap-1.5 border border-[var(--border-color)]">
                  {normalizedTotal && trackedItem ? (
                    <div
                      className="w-fit"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <InlineEpisodeEdit
                        item={{
                          ...trackedItem,
                          total_episodes: normalizedTotal,
                        }}
                        onSave={async (_, newTotal) => {
                          setLocalData(
                            (prev) =>
                              ({
                                ...prev,
                                total_episodes: newTotal,
                                totalEpisodes: newTotal,
                              } as DetailItem)
                          );
                          if (trackedItem) {
                            if (onLibraryUpdate) {
                              onLibraryUpdate(trackedItem.id, {
                                total_episodes: newTotal,
                              });
                            }
                            const { error } = await supabase
                              .from('user_media')
                              .update({ total_episodes: newTotal })
                              .match({ id: trackedItem.id });
                            if (error) console.error(error.message);
                          }
                        }}
                      />
                    </div>
                  ) : (
                    <span className="font-mono">
                      {normalizedTotal ?? '?'} {t('episodes_short')}
                    </span>
                  )}

                  {type !== 'book' && trackedItem && (
                    <InlineRuntimeEdit
                      item={trackedItem}
                      localRuntime={localData.runtime}
                      onSave={async (newRuntime) => {
                        setLocalData(
                          (prev) =>
                            ({ ...prev, runtime: newRuntime } as DetailItem)
                        );
                        if (trackedItem) {
                          if (onLibraryUpdate) {
                            onLibraryUpdate(trackedItem.id, {
                              runtime: newRuntime,
                            });
                          }
                          const { error } = await supabase
                            .from('user_media')
                            .update({ runtime: newRuntime })
                            .match({ id: trackedItem.id });
                          if (error) console.error(error.message);
                        }
                      }}
                    />
                  )}
                </span>
              )}

              <span className="text-xs font-bold text-[var(--text-muted)] bg-[var(--bg-base)] px-3 py-1 rounded-md border border-[var(--border-color)]">
                {year} • {source.toUpperCase()}
              </span>
            </div>

            {localData.creator && (
              <p className="text-sm font-bold text-[var(--primary)] mb-4">
                {t('par')} {String(localData.creator)}
              </p>
            )}

            {genres.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 mb-4">
                {genres.map((genre) => (
                  <span
                    key={String(genre)}
                    className="text-[10px] uppercase tracking-wider bg-[var(--panel-bg-alt)] text-[var(--text-main)] border border-[var(--border-color)] px-3 py-1 rounded-full font-bold"
                  >
                    {String(genre)}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-2 mb-2">
              <button
                type="button"
                onClick={() =>
                  window.open(
                    `https://www.google.com/search?q=${encodeURIComponent(
                      title + ' trailer'
                    )}`,
                    '_blank'
                  )
                }
                className="flex items-center gap-1.5 text-xs font-bold bg-[var(--bg-base)] border border-[var(--border-color)] hover:border-[var(--primary)] hover:text-[var(--primary)] text-[var(--text-main)] px-3 py-2 rounded-lg transition-colors shadow-sm"
              >
                <PlayCircle size={14} /> {t('bande-annonce')}
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    `https://www.google.com/search?q=${encodeURIComponent(
                      title + ' date de sortie'
                    )}`,
                    '_blank'
                  )
                }
                className="flex items-center gap-1.5 text-xs font-bold bg-[var(--bg-base)] border border-[var(--border-color)] hover:border-[var(--primary)] hover:text-[var(--primary)] text-[var(--text-main)] px-3 py-2 rounded-lg transition-colors shadow-sm"
              >
                <CalendarIcon size={14} /> {t('date-de-sortie')}
              </button>
              <button
                type="button"
                onClick={() => void handleShare(localData)}
                disabled={isSharing}
                className={`flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg transition-colors shadow-sm border ${
                  shareCopied
                    ? 'border-emerald-500 text-emerald-500 bg-emerald-500/10'
                    : shareError
                    ? 'border-red-500 text-red-500 bg-red-500/10'
                    : 'bg-[var(--bg-base)] border-[var(--border-color)] hover:border-[var(--primary)] text-[var(--text-main)] hover:text-[var(--primary)]'
                }`}
              >
                {isSharing ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : shareCopied ? (
                  <Check size={14} />
                ) : shareError ? (
                  <X size={14} />
                ) : (
                  <Share size={14} />
                )}
                {shareCopied
                  ? t('lien-copie')
                  : shareError
                  ? t('erreur')
                  : isSharing
                  ? t('creation')
                  : t('partager')}
              </button>
            </div>

            {(isLoadingProviders || streamingProviders.length > 0) && (
              <div className="pt-3 flex items-center justify-center gap-2">
                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                  {t('disponible-sur')}
                </span>
                {isLoadingProviders ? (
                  <Loader2
                    size={12}
                    className="animate-spin text-[var(--text-muted)]"
                  />
                ) : (
                  <div className="flex gap-2">
                    {streamingProviders.map((prov, i) => (
                      <a
                        key={`${prov.name}-${i}`}
                        href={prov.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={prov.name}
                        className="w-6 h-6 rounded-md overflow-hidden hover:scale-110 transition-transform shadow-sm border border-[var(--border-color)]"
                      >
                        {prov.icon ? (
                          <img
                            src={prov.icon}
                            alt={prov.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-[var(--primary)] flex items-center justify-center text-white text-[8px] font-bold">
                            {prov.name.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mb-6 bg-[var(--bg-base)] p-4 rounded-xl border border-[var(--border-color)]">
            <div
              className={`text-sm text-[var(--text-muted)] leading-relaxed ${
                !showFullDesc ? 'line-clamp-3' : ''
              }`}
            >
              {description}
            </div>
            {description.length > 150 && (
              <button
                type="button"
                onClick={() => setShowFullDesc((v) => !v)}
                className="text-xs font-bold text-[var(--primary)] hover:text-[var(--primary-hover)] mt-2 transition-colors"
              >
                {showFullDesc ? t('voir-moins') : t('voir-plus')}
              </button>
            )}
          </div>

          {actionError && (
            <div className="mb-4 p-3 bg-red-500/10 text-red-500 text-xs font-bold rounded-xl border border-red-500/30">
              {actionError}
            </div>
          )}

          {trackedItem && (
            <div className="space-y-4 pt-4 border-t border-[var(--border-color)]">
              <div className="flex gap-2 items-center pt-2">
                <div className="flex-1 flex items-center gap-2">
                  {isEditingLink ? (
                    <div className="relative flex-1 flex items-center">
                      <LinkIcon
                        className="absolute left-3 text-[var(--text-muted)]"
                        size={16}
                      />
                      <input
                        autoFocus
                        type="text"
                        placeholder="https://example.com/serie"
                        value={String(customLink)}
                        onChange={(e) => setCustomLink(e.target.value)}
                        onBlur={() => {
                          setIsEditingLink(false);
                          void saveExtras();
                        }}
                        className="w-full bg-[var(--bg-base)] border border-[var(--primary)] text-[var(--text-main)] text-sm rounded-xl py-3 pl-10 pr-4 focus:outline-none transition-all placeholder:text-[var(--primary)]/50 font-medium"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                      />
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center gap-2">
                      {customLink ? (
                        <a
                          href={
                            customLink.startsWith('http')
                              ? customLink
                              : `https://${customLink}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 flex items-center justify-center gap-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-bold py-3 px-4 rounded-xl transition-all shadow-lg shadow-[var(--shadow-color)]"
                        >
                          <ExternalLink size={16} /> {t('ouvrir-le-lien')}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsEditingLink(true)}
                          className="flex-1 flex items-center justify-center gap-2 bg-[var(--panel-bg-alt)] border border-[var(--border-color)] hover:border-[var(--primary)] text-[var(--text-muted)] hover:text-[var(--text-main)] text-sm font-bold py-3 px-4 rounded-xl transition-all"
                        >
                          <Plus size={16} /> {t('ajouter-un-lien')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsEditingLink(true)}
                        className="p-3 bg-[var(--panel-bg-alt)] border border-[var(--border-color)] hover:border-[var(--primary)] text-[var(--text-muted)] hover:text-[var(--primary)] rounded-xl transition-colors"
                        title={t('modifier-le-lien')}
                      >
                        <Edit2 size={18} />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowReminder((v) => !v)}
                  className={`p-3 rounded-xl border transition-colors flex items-center justify-center shrink-0 ${
                    showReminder ||
                    reminderDays.length > 0 ||
                    reminderExactDate
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-500'
                      : 'bg-[var(--panel-bg-alt)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                  title={t('configurer-un-rappel')}
                >
                  <Bell size={20} />
                </button>
              </div>

              {showReminder && (
                <div className="bg-amber-500/5 border border-amber-500/20 p-4 rounded-xl animate-in fade-in zoom-in-95 duration-200">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-xs font-bold text-amber-500 flex items-center gap-1.5">
                      <BellRing size={14} /> {t('configurer-un-rappel-push')}
                    </p>
                    <div className="flex bg-[var(--bg-base)] border border-[var(--border-color)] rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setReminderType('weekly');
                          void saveExtras({ type: 'weekly' });
                        }}
                        className={`text-[10px] font-bold px-3 py-1.5 rounded-md transition-colors ${
                          reminderType === 'weekly'
                            ? 'bg-amber-500 text-white shadow-sm'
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
                        className={`text-[10px] font-bold px-3 py-1.5 rounded-md transition-colors ${
                          reminderType === 'exact'
                            ? 'bg-amber-500 text-white shadow-sm'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {t('date-precise')}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    {reminderType === 'weekly' ? (
                      <>
                        <div className="flex justify-between items-center gap-2 w-full">
                          {WEEK_DAYS.map((day, idx) => {
                            const isSelected = reminderDays.includes(day.value);
                            return (
                              <button
                                key={`${day.value}-${idx}`}
                                type="button"
                                onClick={() => {
                                  const newDays = isSelected
                                    ? reminderDays.filter(
                                        (d) => d !== day.value
                                      )
                                    : [...reminderDays, day.value];
                                  setReminderDays(newDays);
                                  void saveExtras({ days: newDays });
                                }}
                                className={`w-9 h-9 shrink-0 rounded-full text-xs font-bold flex items-center justify-center transition-all border ${
                                  isSelected
                                    ? 'bg-amber-500 border-amber-500 text-white shadow-md scale-110'
                                    : 'bg-[var(--bg-base)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-amber-500/50'
                                }`}
                              >
                                {t(day.labelKey)}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex gap-2">
                          <div className="flex-1">
                            <CustomSelect
                              value={reminderFreq}
                              onChange={(val) => {
                                setReminderFreq(val);
                                void saveExtras({ freq: val });
                              }}
                              options={[...FREQUENCY_OPTIONS]}
                              placement="top"
                              className="bg-[var(--bg-base)] border-[var(--border-color)] text-[var(--text-main)] focus:border-amber-500"
                            />
                          </div>
                          <div className="relative shrink-0 w-28">
                            <Clock
                              size={16}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                            />
                            <input
                              type="time"
                              value={reminderTime}
                              onChange={(e) => setReminderTime(e.target.value)}
                              onBlur={() => void saveExtras()}
                              className="w-full bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-main)] text-sm font-bold rounded-xl py-3 pl-10 pr-2 outline-none focus:border-amber-500 transition-colors"
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <CalendarIcon
                            size={16}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                          />
                          <input
                            type="date"
                            value={reminderExactDate}
                            onChange={(e) =>
                              setReminderExactDate(e.target.value)
                            }
                            onBlur={() => void saveExtras()}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-main)] text-sm font-bold rounded-xl py-3 pl-10 pr-2 outline-none focus:border-amber-500 transition-colors"
                          />
                        </div>
                        <div className="relative shrink-0 w-28">
                          <Clock
                            size={16}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                          />
                          <input
                            type="time"
                            value={reminderTime}
                            onChange={(e) => setReminderTime(e.target.value)}
                            onBlur={() => void saveExtras()}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-main)] text-sm font-bold rounded-xl py-3 pl-10 pr-2 outline-none focus:border-amber-500 transition-colors"
                          />
                        </div>
                      </div>
                    )}

                    {(reminderDays.length > 0 || reminderExactDate) && (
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
                            .match({ id: trackedItem.id });
                          if (error) console.error(error.message);
                          if (onLibraryUpdate) {
                            onLibraryUpdate(trackedItem.id, {
                              reminder_day: null,
                              reminder_time: null,
                            });
                          }
                          setShowReminder(false);
                        }}
                        className="mt-2 text-[10px] font-bold text-[var(--text-muted)] hover:text-red-500 uppercase tracking-wider flex justify-center items-center gap-1 transition-colors"
                      >
                        <BellOff size={12} /> {t('desactiver-ce-rappel')}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {trackedItem.status === 'completed' ||
              (trackedItem.rewatch_count &&
                trackedItem.rewatch_count > 0) ? (
                <div className="pt-4 border-t border-[var(--border-color)]">
                  <p className="text-xs text-[var(--text-muted)] font-bold uppercase tracking-wider mb-2">
                    {t('progression')}
                  </p>
                  <div className="flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/20 p-3 rounded-xl">
                    <div className="flex-1 flex items-center gap-2">
                      <Clock size={16} className="text-indigo-500" />
                      <span className="text-sm font-bold text-[var(--text-main)]">
                        {t('reprendre')}
                      </span>
                      <input
                        type="number"
                        min="0"
                        className="w-12 bg-[var(--bg-base)] text-xs text-[var(--text-main)] border border-indigo-500/50 rounded px-1 outline-none text-center py-1 font-mono"
                        value={trackedItem.rewatch_count || 0}
                        onChange={async (e) => {
                          const val = parseInt(e.target.value, 10) || 0;
                          if (onLibraryUpdate) {
                            onLibraryUpdate(trackedItem.id, {
                              rewatch_count: val,
                            });
                          }
                          const { error } = await supabase
                            .from('user_media')
                            .update({ rewatch_count: val })
                            .match({ id: trackedItem.id });
                          if (error) console.error(error.message);
                        }}
                      />
                      <span className="text-sm font-bold text-[var(--text-main)]">
                        x
                      </span>
                    </div>
                    {trackedItem.status === 'completed' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const currentCount = trackedItem.rewatch_count || 0;
                          const updates: Partial<LibraryItem> = {
                            status: 'watching',
                            progress: 0,
                            rewatch_count: currentCount + 1,
                            updated_at: new Date().toISOString(),
                          };
                          if (onLibraryUpdate) {
                            onLibraryUpdate(trackedItem.id, updates);
                          }
                          const { error } = await supabase
                            .from('user_media')
                            .update(updates)
                            .match({ id: trackedItem.id });
                          if (error) console.error(error.message);
                        }}
                        className="text-xs font-bold bg-indigo-500 hover:bg-indigo-600 text-white px-3 py-1.5 rounded-lg transition-colors shadow-md"
                      >
                        {t('reprendre')}
                      </button>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="pt-2">
                <div className="pt-4">
                  <p className="text-xs text-[var(--text-muted)] font-bold uppercase tracking-wider mb-2">
                    {t('tags-listes-personnalisees')}
                  </p>
                  <TagEditor
                    currentTags={tags}
                    allTags={allUserTags}
                    onTagsChange={async (newTags) => {
                      setTags(newTags);
                      if (trackedItem) {
                        if (onLibraryUpdate) {
                          onLibraryUpdate(trackedItem.id, { tags: newTags });
                        }
                        const { error } = await supabase
                          .from('user_media')
                          .update({ tags: newTags })
                          .match({ id: trackedItem.id });
                        if (error) console.error(error.message);
                      }
                    }}
                  />
                </div>
              </div>

              <div className="pt-4">
                <div className="flex justify-between items-end mb-2 px-1">
                  <p className="text-xs text-[var(--text-muted)] font-bold uppercase tracking-wider">
                    {t('bloc-note')}
                  </p>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider h-4 transition-opacity duration-300">
                    {syncStatus === 'syncing' && (
                      <>
                        <Loader2
                          size={12}
                          className="animate-spin text-[var(--primary)]"
                        />
                        <span className="text-[var(--primary)]">
                          {t('enregistrement')}
                        </span>
                      </>
                    )}
                    {syncStatus === 'synced' && (
                      <>
                        <Check size={12} className="text-emerald-500" />
                        <span className="text-emerald-500">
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
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-main)] text-sm rounded-xl p-4 min-h-[120px] focus:outline-none focus:border-[var(--primary)] transition-all resize-y placeholder:text-[var(--text-muted)] font-medium custom-scrollbar"
                />
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 p-4 sm:p-6 bg-[var(--panel-bg)]/95 backdrop-blur-xl border-t border-[var(--border-color)] z-20 rounded-b-3xl">
          {!trackedItem ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)] font-bold uppercase tracking-wider text-center">
                {t('ajouter-a-ma-liste')}
              </p>
              {isActing ? (
                <div className="flex justify-center p-2">
                  <Loader2 className="animate-spin text-[var(--primary)]" />
                </div>
              ) : (
                <CustomSelect
                  placement="top"
                  value=""
                  onChange={(val) => void handleAddOrUpdate(val)}
                  options={STATUS_OPTIONS}
                  className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] !text-white border border-transparent shadow-lg shadow-[var(--shadow-color)] text-center justify-center"
                />
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {(trackedItem.status === 'watching' ||
                trackedItem.status === 'on_hold') && (
                <div className="flex items-center gap-3 w-full animate-in fade-in slide-in-from-bottom-2">
                  <span className="text-xs font-mono font-bold text-[var(--text-muted)] w-10 text-right shrink-0">
                    {trackedItem.progress}/
                    {trackedItem.total_episodes || '?'}
                  </span>
                  <div className="flex-1 h-2 bg-[var(--bg-base)] rounded-full overflow-hidden border border-[var(--border-color)]">
                    <div
                      className="h-full bg-[var(--primary)] rounded-full transition-all duration-300"
                      style={{
                        width: `${
                          trackedItem.total_episodes
                            ? Math.min(
                                100,
                                (trackedItem.progress /
                                  trackedItem.total_episodes) *
                                  100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const newProgress = Math.max(
                          0,
                          trackedItem.progress - 1
                        );
                        const updates = {
                          progress: newProgress,
                          updated_at: new Date().toISOString(),
                        };
                        if (onLibraryUpdate) {
                          onLibraryUpdate(trackedItem.id, updates);
                        }
                        const { error } = await supabase
                          .from('user_media')
                          .update(updates)
                          .match({ id: trackedItem.id });
                        if (error) console.error(error.message);
                      }}
                      disabled={trackedItem.progress <= 0}
                      className="w-10 h-10 flex items-center justify-center bg-[var(--panel-bg-alt)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-50 transition-colors"
                    >
                      <Minus size={18} strokeWidth={3} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const newProgress = trackedItem.progress + 1;
                        if (
                          trackedItem.total_episodes &&
                          newProgress > trackedItem.total_episodes
                        ) {
                          return;
                        }

                        const updates: Partial<LibraryItem> = {
                          progress: newProgress,
                          updated_at: new Date().toISOString(),
                        };

                        if (
                          trackedItem.total_episodes &&
                          newProgress === trackedItem.total_episodes
                        ) {
                          updates.status = 'completed';
                        }

                        if (onLibraryUpdate) {
                          onLibraryUpdate(trackedItem.id, updates);
                        }
                        const { error } = await supabase
                          .from('user_media')
                          .update(updates)
                          .match({ id: trackedItem.id });
                        if (error) console.error(error.message);
                      }}
                      disabled={
                        trackedItem.total_episodes !== null &&
                        trackedItem.progress >= trackedItem.total_episodes
                      }
                      className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl shadow-md shadow-[var(--shadow-color)] disabled:opacity-50 transition-transform active:scale-95"
                    >
                      <Plus size={20} strokeWidth={3} />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex w-full items-center h-12 relative">
                <div
                  className={`flex gap-2 h-full transition-all duration-300 ease-in-out ${
                    showDeleteConfirm
                      ? 'w-0 opacity-0 pointer-events-none overflow-hidden'
                      : 'w-full opacity-100 pr-14'
                  }`}
                >
                  <div className="flex-1 min-w-[100px] h-full">
                    <CustomSelect
                      placement="top"
                      value={String(trackedItem.status)}
                      onChange={(val) => void handleAddOrUpdate(val)}
                      options={STATUS_OPTIONS.filter((o) => o.value !== '')}
                      className="bg-[var(--panel-bg-alt)] border border-[var(--border-color)] h-full"
                    />
                  </div>
                  <Button
                    variant="ghost"
                    className={`!p-3 shrink-0 rounded-xl h-full border ${
                      trackedItem.rating !== null
                        ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                        : 'border-[var(--border-color)] bg-[var(--panel-bg-alt)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                    onClick={
                      trackedItem.rating !== null
                        ? () => void handleRemoveFromRanking()
                        : () => void handleAddToRanking()
                    }
                    title={
                      trackedItem.rating !== null
                        ? t('retirer-du-classement')
                        : t('ajouter-au-classement')
                    }
                  >
                    <Trophy
                      size={20}
                      className={
                        trackedItem.rating !== null
                          ? 'fill-amber-500 text-amber-500'
                          : ''
                      }
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    className={`!p-3 shrink-0 rounded-xl h-full border ${
                      trackedItem.is_favorite
                        ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                        : 'border-[var(--border-color)] bg-[var(--panel-bg-alt)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                    onClick={() => void toggleFavoriteModal()}
                    title={t('favori')}
                  >
                    <Heart
                      size={20}
                      className={
                        trackedItem.is_favorite
                          ? 'fill-rose-500 text-rose-500'
                          : ''
                      }
                    />
                  </Button>
                </div>

                <div
                  className={`absolute top-0 bottom-0 right-0 h-full bg-red-500/10 border border-red-500/30 rounded-xl transition-all duration-300 ease-in-out overflow-hidden ${
                    showDeleteConfirm ? 'w-full' : 'w-12'
                  }`}
                >
                  <div
                    className={`absolute inset-0 flex items-center justify-between px-4 transition-opacity duration-300 whitespace-nowrap ${
                      showDeleteConfirm
                        ? 'opacity-100 delay-100'
                        : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    <span className="text-sm font-bold text-red-500">
                      {t('etes-vous-sur')}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(false)}
                        className="px-3 py-1.5 bg-[var(--panel-bg-alt)] border border-[var(--border-color)] text-[var(--text-main)] text-xs font-bold rounded-lg transition-colors hover:bg-[var(--border-color)]"
                      >
                        {t('non')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDeleteConfirm(false);
                          void handleRemove();
                        }}
                        className="px-3 py-1.5 bg-red-500 text-white text-xs font-bold rounded-lg shadow-md hover:bg-red-600 transition-transform active:scale-95"
                      >
                        {t('oui')}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className={`absolute inset-0 w-full h-full flex items-center justify-center text-red-500 hover:bg-red-500/20 transition-opacity duration-200 ${
                      showDeleteConfirm
                        ? 'opacity-0 pointer-events-none'
                        : 'opacity-100 delay-100'
                    }`}
                    title={t('supprimer-de-la-liste')}
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};