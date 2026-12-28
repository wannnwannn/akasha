import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Globe,
  Heart,
  ListChecks,
  Loader2,
  NotebookPen,
  Share,
  Sparkles,
  Trophy,
  Tv,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';
import { copyTextToClipboard } from '../../lib/clipboard';
import { getTrueProgress } from '../../utils/progress';
import { Button } from '../ui/Button';

interface AkashaWrappedProps {
  library: LibraryItem[];
  year: number;
  onClose: () => void;
}

interface ObsessionInsight {
  title: string;
  cover: string | null;
  hours: number;
  format: string;
}

interface HabitInsight {
  id: string;
  titleKey: string;
  descKey: string;
  stat: string;
  icon: LucideIcon;
}

interface AuraPalette {
  aurora1: string;
  aurora2: string;
  aurora3: string;
}

interface AuraDefinition {
  id: string;
  nameKey: string;
  palette: AuraPalette;
  gate: (i: WrappedInsights) => boolean;
  score: (i: WrappedInsights) => number;
}

interface FormatCount {
  type: string;
  count: number;
}

interface WrappedInsights {
  yearItems: LibraryItem[];
  totalAdded: number;
  totalCompleted: number;
  totalWatching: number;
  totalPlanned: number;
  totalOnHold: number;
  totalFavorites: number;
  totalRanked: number;
  totalRewatches: number;

  totalMinutes: number;
  hoursSpent: number;
  equivalentDays: string;
  videoEpisodes: number;
  readChapters: number;

  avgRuntime: number | null;
  longestRuntime: { title: string; minutes: number } | null;
  shortestRuntime: { title: string; minutes: number } | null;

  topGenres: { name: string; count: number }[];
  genresCovered: number;

  topCreator: { name: string; count: number } | null;
  creatorsCovered: number;

  topTags: { name: string; count: number }[];
  tagsCovered: number;

  topYear: { year: string; count: number } | null;

  favoriteType: FormatCount | null;
  formatDistribution: FormatCount[];

  platformCounts: { name: string; count: number }[];
  topPlatform: { name: string; count: number } | null;

  rankedTop3: LibraryItem[];
  rankedCount: number;

  notesCount: number;
  notesChars: number;
  longestNote: { title: string; chars: number } | null;

  linksCount: number;
  remindersCount: number;

  obsession: ObsessionInsight | null;

  completionRate: number;
  watchRatio: number;
  readRatio: number;

  habits: HabitInsight[];
}

const AURA_DEFINITIONS: AuraDefinition[] = [
  {
    id: 'explorer',
    nameKey: 'wrapped_aura_explorer',
    palette: { aurora1: '#e11d48', aurora2: '#9333ea', aurora3: '#fb7185' },
    gate: (i) => i.genresCovered >= 4 && i.formatDistribution.length >= 2,
    score: (i) =>
      Math.min(1, i.genresCovered / 10) * 0.5 +
      Math.min(1, i.formatDistribution.length / 5) * 0.5,
  },
  {
    id: 'marathoner',
    nameKey: 'wrapped_aura_marathoner',
    palette: { aurora1: '#f97316', aurora2: '#ef4444', aurora3: '#facc15' },
    gate: (i) => i.totalAdded >= 3 && i.completionRate >= 50,
    score: (i) =>
      Math.min(1, i.completionRate / 100) * 0.7 +
      Math.min(1, i.totalCompleted / 10) * 0.3,
  },
  {
    id: 'collector',
    nameKey: 'wrapped_aura_collector',
    palette: { aurora1: '#6366f1', aurora2: '#06b6d4', aurora3: '#a855f7' },
    gate: (i) => i.totalPlanned >= 3 && i.totalPlanned > i.totalCompleted,
    score: (i) =>
      Math.min(1, i.totalPlanned / Math.max(1, i.totalAdded)) * 0.8 +
      Math.min(1, i.totalOnHold / 5) * 0.2,
  },
  {
    id: 'series_binger',
    nameKey: 'wrapped_aura_series_binger',
    palette: { aurora1: '#e11d48', aurora2: '#7c3aed', aurora3: '#f43f5e' },
    gate: (i) =>
      i.videoEpisodes >= 150 &&
      i.avgRuntime !== null &&
      i.avgRuntime <= 50 &&
      i.watchRatio >= 65,
    score: (i) =>
      Math.min(1, i.videoEpisodes / 400) * 0.5 +
      Math.min(1, i.hoursSpent / 400) * 0.3 +
      Math.min(1, i.watchRatio / 100) * 0.2,
  },
  {
    id: 'cinephile',
    nameKey: 'wrapped_aura_cinephile',
    palette: { aurora1: '#be123c', aurora2: '#7c2d12', aurora3: '#f97316' },
    gate: (i) =>
      i.avgRuntime !== null &&
      i.avgRuntime >= 95 &&
      i.topGenres.some((g) =>
        ['drama', 'thriller', 'science fiction', 'action', 'crime'].includes(
          g.name.toLowerCase()
        )
      ),
    score: (i) =>
      Math.min(1, (i.avgRuntime ?? 0) / 140) * 0.5 +
      Math.min(1, i.totalAdded / 30) * 0.3 +
      (i.topGenres.length > 0 ? 0.2 : 0),
  },
  {
    id: 'night_owl',
    nameKey: 'wrapped_aura_night_owl',
    palette: { aurora1: '#312e81', aurora2: '#6366f1', aurora3: '#a855f7' },
    gate: (i) =>
      i.formatDistribution.length >= 4 &&
      i.hoursSpent >= 80 &&
      i.videoEpisodes >= 100,
    score: (i) =>
      Math.min(1, i.formatDistribution.length / 6) * 0.4 +
      Math.min(1, i.hoursSpent / 300) * 0.3 +
      Math.min(1, i.videoEpisodes / 300) * 0.3,
  },
  {
    id: 'reader',
    nameKey: 'wrapped_aura_reader',
    palette: { aurora1: '#10b981', aurora2: '#14b8a6', aurora3: '#34d399' },
    gate: (i) => i.readChapters >= 10 && i.readRatio >= 40,
    score: (i) =>
      Math.min(1, i.readRatio / 100) * 0.7 +
      Math.min(1, i.readChapters / 100) * 0.3,
  },
  {
    id: 'loyal',
    nameKey: 'wrapped_aura_loyal',
    palette: { aurora1: '#f59e0b', aurora2: '#b45309', aurora3: '#fbbf24' },
    gate: (i) => Boolean(i.topCreator && i.topCreator.count >= 3),
    score: (i) =>
      i.topCreator
        ? Math.min(1, i.topCreator.count / Math.max(1, i.totalAdded))
        : 0,
  },
  {
    id: 'archivist',
    nameKey: 'wrapped_aura_archivist',
    palette: { aurora1: '#3b82f6', aurora2: '#6366f1', aurora3: '#0ea5e9' },
    gate: (i) => i.notesCount >= 3 && i.notesChars >= 300,
    score: (i) =>
      Math.min(1, i.notesCount / Math.max(1, i.totalAdded)) * 0.6 +
      Math.min(1, i.notesChars / 2000) * 0.4,
  },
  {
    id: 'planner',
    nameKey: 'wrapped_aura_planner',
    palette: { aurora1: '#f59e0b', aurora2: '#ea580c', aurora3: '#fb7185' },
    gate: (i) => i.remindersCount >= 2,
    score: (i) => Math.min(1, i.remindersCount / Math.max(3, i.totalAdded * 0.2)),
  },
  {
    id: 'curator',
    nameKey: 'wrapped_aura_curator',
    palette: { aurora1: '#eab308', aurora2: '#f59e0b', aurora3: '#b45309' },
    gate: (i) => i.rankedCount >= 3,
    score: (i) =>
      Math.min(1, i.rankedCount / Math.max(1, i.totalAdded)) * 0.7 +
      Math.min(1, i.totalFavorites / 10) * 0.3,
  },
  {
    id: 'devotee',
    nameKey: 'wrapped_aura_devotee',
    palette: { aurora1: '#f43f5e', aurora2: '#e11d48', aurora3: '#fb7185' },
    gate: (i) => i.totalFavorites >= 5,
    score: (i) =>
      Math.min(1, i.totalFavorites / Math.max(5, i.totalAdded * 0.5)),
  },
  {
    id: 'stylist',
    nameKey: 'wrapped_aura_stylist',
    palette: { aurora1: '#a855f7', aurora2: '#ec4899', aurora3: '#8b5cf6' },
    gate: (i) => i.tagsCovered >= 3,
    score: (i) =>
      Math.min(1, i.tagsCovered / 10) * 0.5 +
      Math.min(
        1,
        i.topTags.reduce((a, t) => a + t.count, 0) /
          Math.max(3, i.totalAdded)
      ) *
        0.5,
  },
  {
    id: 'rewatcher',
    nameKey: 'wrapped_aura_rewatcher',
    palette: { aurora1: '#0ea5e9', aurora2: '#38bdf8', aurora3: '#22d3ee' },
    gate: (i) => i.totalRewatches >= 2,
    score: (i) => Math.min(1, i.totalRewatches / 10),
  },
  {
    id: 'linker',
    nameKey: 'wrapped_aura_linker',
    palette: { aurora1: '#ef4444', aurora2: '#f97316', aurora3: '#facc15' },
    gate: (i) => i.linksCount >= 3,
    score: (i) => Math.min(1, i.linksCount / Math.max(3, i.totalAdded * 0.15)),
  },
  {
    id: 'balanced',
    nameKey: 'wrapped_aura_balanced',
    palette: { aurora1: '#10b981', aurora2: '#6366f1', aurora3: '#f43f5e' },
    gate: (i) =>
      i.videoEpisodes > 0 && i.readChapters > 0 && i.totalAdded >= 5,
    score: (i) => Math.max(0, 1 - Math.abs(i.watchRatio - i.readRatio) / 100),
  },
];

const getNumberLocale = (lang: string) =>
  lang === 'fr' ? 'fr-FR' : 'en-US';

const formatInt = (n: number, lang: string) =>
  new Intl.NumberFormat(getNumberLocale(lang)).format(Math.round(n));

const formatDecimal = (n: number, lang: string, digits = 1) =>
  new Intl.NumberFormat(getNumberLocale(lang), {
    maximumFractionDigits: digits,
  }).format(n);

const formatPercent = (n: number, lang: string) =>
  `${formatDecimal(n, lang, 0)}%`;

const isSameYear = (iso: string | undefined | null, year: number) => {
  if (!iso) return false;
  const d = new Date(iso);
  return !Number.isNaN(d.getTime()) && d.getFullYear() === year;
};

const computeInsights = (
  library: LibraryItem[],
  year: number,
  lang: string
): WrappedInsights => {
  const yearItems = library.filter(
    (item) =>
      isSameYear(item.updated_at, year) || isSameYear(item.created_at, year)
  );

  const totalAdded = yearItems.length;
  const totalCompleted = yearItems.filter(
    (i) => i.status === 'completed'
  ).length;
  const totalWatching = yearItems.filter(
    (i) => i.status === 'watching'
  ).length;
  const totalPlanned = yearItems.filter(
    (i) => i.status === 'planning'
  ).length;
  const totalOnHold = yearItems.filter(
    (i) => i.status === 'on_hold'
  ).length;
  const totalFavorites = yearItems.filter((i) => i.is_favorite).length;
  const rankedItems = yearItems.filter(
    (i) => typeof i.rating === 'number' && i.rating !== null
  );
  const totalRanked = rankedItems.length;
  const totalRewatches = yearItems.reduce(
    (acc, i) => acc + (i.rewatch_count || 0),
    0
  );

  const genreCounts: Record<string, number> = {};
  const typeCounts: Record<string, number> = {};
  const creatorCounts: Record<string, number> = {};
  const tagCounts: Record<string, number> = {};
  const platformCounts: Record<string, number> = {};
  const itemYears: Record<string, number> = {};

  let totalMinutes = 0;
  let videoEpisodes = 0;
  let readChapters = 0;
  let notesCount = 0;
  let notesChars = 0;
  let longestNote: { title: string; chars: number } | null = null;
  let linksCount = 0;
  let remindersCount = 0;
  let obsState: { item: LibraryItem | null; minutes: number } = {
    item: null,
    minutes: 0,
  };

  const runtimes: { title: string; minutes: number }[] = [];

  yearItems.forEach((item) => {
    const progress = getTrueProgress(item);
    const isRead = ['manga', 'webtoon', 'book'].includes(item.type);
    if (isRead) readChapters += progress;
    else videoEpisodes += progress;

    typeCounts[item.type] = (typeCounts[item.type] || 0) + 1;
    if (item.creator) {
      creatorCounts[item.creator] = (creatorCounts[item.creator] || 0) + 1;
    }
    (item.tags || []).forEach((tag) => {
      if (!tag) return;
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
    (item.genres || []).forEach((g) => {
      genreCounts[g] = (genreCounts[g] || 0) + 1;
    });

    const platform = (item.source || 'unknown').toLowerCase();
    platformCounts[platform] = (platformCounts[platform] || 0) + 1;

    if (item.year) {
      const y = String(item.year);
      itemYears[y] = (itemYears[y] || 0) + 1;
    }

    if (item.notes && item.notes.trim().length > 0) {
      notesCount += 1;
      const len = item.notes.trim().length;
      notesChars += len;
      if (!longestNote || len > longestNote.chars) {
        longestNote = { title: item.title, chars: len };
      }
    }
    if (item.custom_link && item.custom_link.trim().length > 0) {
      linksCount += 1;
    }
    if (item.reminder_day || item.reminder_time) {
      remindersCount += 1;
    }

    let unitTime = 20;
    if (item.type === 'movie') unitTime = item.runtime || 100;
    else if (item.type === 'tv') unitTime = item.runtime || 45;
    else if (item.type === 'anime') unitTime = item.runtime || 24;
    else if (item.type === 'manga' || item.type === 'webtoon') unitTime = 10;
    else if (item.type === 'book') unitTime = 5;
    else if (item.type === 'youtube') unitTime = item.runtime || 10;

    const spent = progress * unitTime;
    totalMinutes += spent;

    if (item.runtime && item.runtime > 0) {
      runtimes.push({ title: item.title, minutes: item.runtime });
    }

    if (spent > obsState.minutes && progress > 0) {
      obsState = { item, minutes: spent };
    }
  });

  const hoursSpent = totalMinutes / 60;
  const equivalentDays = formatDecimal(totalMinutes / (60 * 24), lang, 1);

  const sortedGenres = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
  const topGenres = sortedGenres.slice(0, 3);

  const sortedTypes: FormatCount[] = Object.entries(typeCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => ({ type, count }));

  const sortedCreators = Object.entries(creatorCounts).sort(
    (a, b) => b[1] - a[1]
  );
  const topCreator = sortedCreators.length
    ? { name: sortedCreators[0][0], count: sortedCreators[0][1] }
    : null;

  const sortedTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
  const topTags = sortedTags.slice(0, 3);

  const sortedYears = Object.entries(itemYears).sort((a, b) => b[1] - a[1]);
  const topYear = sortedYears.length
    ? { year: sortedYears[0][0], count: sortedYears[0][1] }
    : null;

  const sortedPlatforms = Object.entries(platformCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
  const firstPlatform = sortedPlatforms[0];
  const topPlatform = firstPlatform
    ? { name: firstPlatform.name, count: firstPlatform.count }
    : null;

  const rankedTop3 = [...rankedItems]
    .sort((a, b) => (a.rating ?? 999) - (b.rating ?? 999))
    .slice(0, 3);

  const avgRuntime = runtimes.length
    ? Math.round(
        runtimes.reduce((acc, r) => acc + r.minutes, 0) / runtimes.length
      )
    : null;

  const longestRuntime = runtimes.length
    ? runtimes.reduce((a, b) => (b.minutes > a.minutes ? b : a))
    : null;
  const shortestRuntime = runtimes.length
    ? runtimes.reduce((a, b) => (b.minutes < a.minutes ? b : a))
    : null;

  const completionRate =
    totalAdded > 0 ? (totalCompleted / totalAdded) * 100 : 0;
  const totalInteractions = videoEpisodes + readChapters;
  const watchRatio =
    totalInteractions > 0 ? (videoEpisodes / totalInteractions) * 100 : 0;
  const readRatio =
    totalInteractions > 0 ? 100 - watchRatio : 0;

  const obsession: ObsessionInsight | null = obsState.item
    ? {
        title: obsState.item.title,
        cover: obsState.item.cover_url,
        hours: Math.max(1, Math.round(obsState.minutes / 60)),
        format: obsState.item.type,
      }
    : null;

  const habits: HabitInsight[] = [];

  if (totalAdded >= 3 && completionRate >= 50) {
    habits.push({
      id: 'marathon',
      titleKey: 'wrapped_habit_marathon',
      descKey: 'wrapped_habit_marathon_desc',
      stat: formatPercent(completionRate, lang),
      icon: Check,
    });
  }
  if (totalPlanned >= 3 && totalPlanned > totalCompleted) {
    habits.push({
      id: 'collector',
      titleKey: 'wrapped_habit_collector',
      descKey: 'wrapped_habit_collector_desc',
      stat: formatInt(totalPlanned, lang),
      icon: ListChecks,
    });
  }
  if (Object.keys(typeCounts).length >= 3) {
    habits.push({
      id: 'multi',
      titleKey: 'wrapped_habit_multi',
      descKey: 'wrapped_habit_multi_desc',
      stat: formatInt(Object.keys(typeCounts).length, lang),
      icon: Globe,
    });
  }
  if (avgRuntime !== null && avgRuntime >= 90) {
    habits.push({
      id: 'binge',
      titleKey: 'wrapped_habit_bingewatcher',
      descKey: 'wrapped_habit_bingewatcher_desc',
      stat: `${formatInt(avgRuntime, lang)} min`,
      icon: Tv,
    });
  }
  if (totalInteractions > 0 && readRatio >= 25) {
    habits.push({
      id: 'reader',
      titleKey: 'wrapped_habit_reader',
      descKey: 'wrapped_habit_reader_desc',
      stat: formatPercent(readRatio, lang),
      icon: BookOpen,
    });
  }
  if (topCreator && topCreator.count >= 3) {
    habits.push({
      id: 'loyal',
      titleKey: 'wrapped_habit_loyal',
      descKey: 'wrapped_habit_loyal_desc',
      stat: `${topCreator.name} · ${formatInt(topCreator.count, lang)}`,
      icon: Award,
    });
  }
  if (remindersCount >= 2) {
    habits.push({
      id: 'reminder',
      titleKey: 'wrapped_habit_reminder',
      descKey: 'wrapped_habit_reminder_desc',
      stat: formatInt(remindersCount, lang),
      icon: Bell,
    });
  }
  if (notesCount >= 3) {
    habits.push({
      id: 'note',
      titleKey: 'wrapped_habit_note',
      descKey: 'wrapped_habit_note_desc',
      stat: formatInt(notesCount, lang),
      icon: NotebookPen,
    });
  }
  if (totalRanked >= 3) {
    habits.push({
      id: 'ranking',
      titleKey: 'wrapped_habit_ranking',
      descKey: 'wrapped_habit_ranking_desc',
      stat: formatInt(totalRanked, lang),
      icon: Trophy,
    });
  }
  if (totalFavorites >= 5) {
    habits.push({
      id: 'favorite',
      titleKey: 'wrapped_habit_favorite',
      descKey: 'wrapped_habit_favorite_desc',
      stat: formatInt(totalFavorites, lang),
      icon: Heart,
    });
  }

  return {
    yearItems,
    totalAdded,
    totalCompleted,
    totalWatching,
    totalPlanned,
    totalOnHold,
    totalFavorites,
    totalRanked,
    totalRewatches,
    totalMinutes,
    hoursSpent,
    equivalentDays,
    videoEpisodes,
    readChapters,
    avgRuntime,
    longestRuntime,
    shortestRuntime,
    topGenres,
    genresCovered: sortedGenres.length,
    topCreator,
    creatorsCovered: sortedCreators.length,
    topTags,
    tagsCovered: sortedTags.length,
    topYear,
    favoriteType: sortedTypes.length ? sortedTypes[0] : null,
    formatDistribution: sortedTypes,
    platformCounts: sortedPlatforms,
    topPlatform,
    rankedTop3,
    rankedCount: totalRanked,
    notesCount,
    notesChars,
    longestNote,
    linksCount,
    remindersCount,
    obsession,
    completionRate,
    watchRatio,
    readRatio,
    habits: habits.slice(0, 8),
  };
};

const pickAura = (insights: WrappedInsights): AuraDefinition => {
  const eligible = AURA_DEFINITIONS.filter((def) => def.gate(insights));
  const pool = eligible.length > 0 ? eligible : AURA_DEFINITIONS;

  let best = pool[0];
  let bestScore = -Infinity;

  pool.forEach((def) => {
    const s = def.score(insights);
    if (s > bestScore) {
      bestScore = s;
      best = def;
    }
  });

  if (bestScore <= 0.05) {
    return (
      pool.find((d) => d.id === 'balanced') ||
      pool.find((d) => d.id === 'explorer') ||
      AURA_DEFINITIONS[AURA_DEFINITIONS.length - 1]
    );
  }

  return best;
};

const formatLabelFor = (type: string, t: (k: string) => string) => {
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

const AnimatedNumber = ({
  value,
  lang,
  digits = 0,
  duration = 1100,
  className = '',
}: {
  value: number;
  lang: string;
  digits?: number;
  duration?: number;
  className?: string;
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(value * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  const formatted =
    digits > 0
      ? formatDecimal(display, lang, digits)
      : formatInt(display, lang);

  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
};

export const AkashaWrapped = ({
  library,
  year,
  onClose,
}: AkashaWrappedProps) => {
  const { lang, t } = useLang();
  const [currentStep, setCurrentStep] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const toastTimer = useRef<number | null>(null);

  const insights = useMemo(
    () => computeInsights(library, year, lang),
    [library, year, lang]
  );

  const aura = useMemo(() => pickAura(insights), [insights]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setShareToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setShareToast(null), 2400);
  }, []);

  const slides = useMemo(() => {
    const list: {
      id: string;
      title: string;
      render: () => ReactNode;
    }[] = [];

    list.push({
      id: 'intro',
      title: t('wrapped_slide_loading'),
      render: () => (
        <div className="text-center space-y-6 max-w-md mx-auto">
          <div className="wrapped-hit inline-flex p-4 rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)]">
            <Flame size={40} className="text-[var(--primary)]" />
          </div>
          <h2 className="wrapped-reveal wrapped-delay-1 text-3xl sm:text-4xl font-bold tracking-tight text-[var(--wrapped-text-strong)] leading-none">
            Akasha Wrapped {year}
          </h2>
          <p className="wrapped-reveal wrapped-delay-2 text-sm text-[var(--wrapped-text-muted)]">
            {t('wrapped_slide_loading')}
          </p>
        </div>
      ),
    });

    if (insights.totalAdded > 0) {
      list.push({
        id: 'screen_time',
        title: t('wrapped_slide_screen_time'),
        render: () => (
          <div className="text-center space-y-5 max-w-md mx-auto">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)]">
              {t('wrapped_slide_screen_time')}
            </p>
            <div className="wrapped-hit wrapped-delay-1 text-6xl sm:text-7xl font-bold tracking-tight text-[var(--wrapped-text-strong)] leading-none">
              <AnimatedNumber
                value={insights.hoursSpent}
                lang={lang}
                digits={1}
              />
              <span className="text-xl font-medium text-[var(--wrapped-text-muted)] ml-1">
                h
              </span>
            </div>
            <p className="wrapped-reveal wrapped-delay-3 text-sm text-[var(--wrapped-text-muted)]">
              {insights.equivalentDays} {t('wrapped_label_days')}
            </p>
          </div>
        ),
      });
    }

    if (insights.videoEpisodes > 0 || insights.readChapters > 0) {
      list.push({
        id: 'volume',
        title: t('wrapped_slide_volume'),
        render: () => (
          <div className="grid grid-cols-2 gap-3 max-w-md w-full mx-auto">
            <div className="wrapped-reveal wrapped-delay-1 rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] p-5 text-center">
              <Tv size={22} className="mx-auto text-[var(--format-tv)] mb-2" />
              <div className="text-3xl font-bold text-[var(--wrapped-text-strong)]">
                <AnimatedNumber
                  value={insights.videoEpisodes}
                  lang={lang}
                />
              </div>
              <div className="text-xs text-[var(--wrapped-text-muted)] mt-1">
                {t('wrapped_label_episodes')}
              </div>
            </div>
            <div className="wrapped-reveal wrapped-delay-2 rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] p-5 text-center">
              <BookOpen
                size={22}
                className="mx-auto text-[var(--format-book)] mb-2"
              />
              <div className="text-3xl font-bold text-[var(--wrapped-text-strong)]">
                <AnimatedNumber
                  value={insights.readChapters}
                  lang={lang}
                />
              </div>
              <div className="text-xs text-[var(--wrapped-text-muted)] mt-1">
                {t('wrapped_label_chapters')}
              </div>
            </div>
          </div>
        ),
      });
    }

    if (insights.formatDistribution.length > 0) {
      list.push({
        id: 'formats',
        title: t('wrapped_slide_formats'),
        render: () => (
          <div className="max-w-md w-full mx-auto space-y-3">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)] text-center">
              {t('wrapped_slide_formats')}
            </p>
            <div className="space-y-2">
              {insights.formatDistribution.map((f: FormatCount, idx) => {
                const pct = Math.round(
                  (f.count / Math.max(1, insights.totalAdded)) * 100
                );
                return (
                  <div
                    key={f.type}
                    className={`wrapped-reveal wrapped-delay-${Math.min(
                      5,
                      idx + 1
                    )} rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] px-4 py-3`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-[var(--wrapped-text-strong)]">
                        {formatLabelFor(f.type, t)}
                      </span>
                      <span className="text-sm tabular-nums text-[var(--wrapped-text-muted)]">
                        {formatInt(f.count, lang)} · {pct}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full bg-[var(--border-color)]/40 overflow-hidden">
                      <div
                        className="h-full bg-[var(--primary)] wrapped-bar-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ),
      });
    }

    if (insights.habits.length > 0) {
      list.push({
        id: 'habits',
        title: t('wrapped_slide_habits'),
        render: () => (
          <div className="max-w-md w-full mx-auto space-y-3">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)] text-center">
              {t('wrapped_slide_habits')}
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              {insights.habits.map((h, idx) => {
                const Icon = h.icon;
                return (
                  <div
                    key={h.id}
                    className={`wrapped-reveal wrapped-delay-${Math.min(
                      5,
                      idx + 1
                    )} flex items-start gap-3 rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] p-3.5`}
                  >
                    <Icon
                      size={16}
                      className="mt-0.5 text-[var(--primary)] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--wrapped-text-strong)]">
                          {t(h.titleKey)}
                        </span>
                        <span className="text-xs tabular-nums text-[var(--wrapped-text-muted)]">
                          {h.stat}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--wrapped-text-muted)] mt-0.5">
                        {t(h.descKey)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ),
      });
    }

    const obs = insights.obsession;
    if (obs) {
      list.push({
        id: 'obsession',
        title: t('wrapped_slide_obsession'),
        render: () => (
          <div className="text-center space-y-4 max-w-xs mx-auto">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)]">
              {t('wrapped_slide_obsession')}
            </p>
            <div className="wrapped-hit wrapped-delay-1 w-32 aspect-[2/3] mx-auto rounded-none overflow-hidden border border-[var(--wrapped-card-border)] bg-[var(--surface-3)]">
              {obs.cover ? (
                <img
                  src={obs.cover}
                  alt={obs.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen
                  size={24}
                  className="m-auto h-full text-[var(--wrapped-text-muted)]"
                />
              )}
            </div>
            <h3 className="wrapped-reveal wrapped-delay-2 text-lg font-bold text-[var(--wrapped-text-strong)] truncate">
              {obs.title}
            </h3>
            <p className="wrapped-reveal wrapped-delay-3 text-xs tabular-nums text-[var(--wrapped-text-muted)]">
              <AnimatedNumber value={obs.hours} lang={lang} /> h
            </p>
          </div>
        ),
      });
    }

    if (insights.rankedTop3.length > 0) {
      list.push({
        id: 'top3',
        title: t('wrapped_slide_top'),
        render: () => (
          <div className="max-w-sm w-full mx-auto space-y-3">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)] text-center">
              {t('wrapped_slide_top')}
            </p>
            <div className="space-y-2">
              {insights.rankedTop3.map((item, idx) => (
                <div
                  key={item.id}
                  className={`wrapped-reveal wrapped-delay-${Math.min(
                    5,
                    idx + 1
                  )} flex items-center gap-3 rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] p-3`}
                >
                  <span className="text-lg font-bold tabular-nums text-[var(--wrapped-text-strong)] w-6 text-center">
                    {idx + 1}
                  </span>
                  <div className="w-9 aspect-[2/3] rounded-none overflow-hidden bg-[var(--surface-3)] shrink-0">
                    {item.cover_url ? (
                      <img
                        src={item.cover_url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookOpen
                        size={14}
                        className="m-auto h-full text-[var(--wrapped-text-muted)]"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--wrapped-text-strong)] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[var(--wrapped-text-muted)]">
                      {formatLabelFor(item.type, t)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ),
      });
    }

    const topCreator = insights.topCreator;
    if (topCreator) {
      list.push({
        id: 'creators',
        title: t('wrapped_slide_creators'),
        render: () => (
          <div className="text-center space-y-3 max-w-md mx-auto">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)]">
              {t('wrapped_slide_creators')}
            </p>
            <h3 className="wrapped-hit wrapped-delay-1 text-2xl font-bold text-[var(--wrapped-text-strong)]">
              {topCreator.name}
            </h3>
            <p className="wrapped-reveal wrapped-delay-2 text-sm tabular-nums text-[var(--wrapped-text-muted)]">
              <AnimatedNumber value={topCreator.count} lang={lang} />
            </p>
          </div>
        ),
      });
    }

    if (insights.topPlatform) {
      list.push({
        id: 'platforms',
        title: t('wrapped_slide_platforms'),
        render: () => (
          <div className="max-w-md w-full mx-auto space-y-3">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)] text-center">
              {t('wrapped_slide_platforms')}
            </p>
            <div className="space-y-2">
              {insights.platformCounts.slice(0, 4).map((p, idx) => (
                <div
                  key={p.name}
                  className={`wrapped-reveal wrapped-delay-${Math.min(
                    5,
                    idx + 1
                  )} flex items-center justify-between gap-3 rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] px-4 py-3`}
                >
                  <span className="text-sm font-medium text-[var(--wrapped-text-strong)] uppercase">
                    {p.name}
                  </span>
                  <span className="text-sm tabular-nums text-[var(--wrapped-text-muted)]">
                    {formatInt(p.count, lang)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ),
      });
    }

    if (insights.notesCount > 0) {
      list.push({
        id: 'notes',
        title: t('wrapped_slide_notes'),
        render: () => (
          <div className="text-center space-y-3 max-w-md mx-auto">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)]">
              {t('wrapped_slide_notes')}
            </p>
            <div className="wrapped-hit wrapped-delay-1 text-4xl font-bold text-[var(--wrapped-text-strong)]">
              <AnimatedNumber value={insights.notesCount} lang={lang} />
            </div>
            <p className="wrapped-reveal wrapped-delay-2 text-sm text-[var(--wrapped-text-muted)]">
              {formatInt(insights.notesChars, lang)} {t('wrapped_notes_chars')}
            </p>
          </div>
        ),
      });
    }

    if (insights.remindersCount > 0) {
      list.push({
        id: 'reminders',
        title: t('wrapped_slide_reminders'),
        render: () => (
          <div className="text-center space-y-3 max-w-md mx-auto">
            <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)]">
              {t('wrapped_slide_reminders')}
            </p>
            <div className="wrapped-hit wrapped-delay-1 text-4xl font-bold text-[var(--wrapped-text-strong)]">
              <AnimatedNumber value={insights.remindersCount} lang={lang} />
            </div>
            <p className="wrapped-reveal wrapped-delay-2 text-sm text-[var(--wrapped-text-muted)]">
              {t('wrapped_slide_reminders')}
            </p>
          </div>
        ),
      });
    }

    list.push({
      id: 'aura',
      title: t('wrapped_slide_aura'),
      render: () => {
        const topFormat = insights.favoriteType;
        const topGenre = insights.topGenres[0];
        const topPlatform = insights.topPlatform;

        const summaryRows: {
          icon: LucideIcon;
          label: string;
          value: string;
        }[] = [
          {
            icon: Flame,
            label: t('wrapped_slide_screen_time'),
            value: `${formatDecimal(insights.hoursSpent, lang, 1)} h`,
          },
          {
            icon: Check,
            label: t('wrapped_label_completed'),
            value: `${formatInt(insights.totalCompleted, lang)} / ${formatInt(
              insights.totalAdded,
              lang
            )}`,
          },
          {
            icon: Tv,
            label: t('wrapped_label_episodes'),
            value: formatInt(insights.videoEpisodes, lang),
          },
          {
            icon: BookOpen,
            label: t('wrapped_label_chapters'),
            value: formatInt(insights.readChapters, lang),
          },
        ];

        if (topFormat) {
          summaryRows.push({
            icon: Globe,
            label: t('wrapped_slide_formats'),
            value: `${formatLabelFor(topFormat.type, t)} · ${formatInt(
              topFormat.count,
              lang
            )}`,
          });
        }

        if (topGenre) {
          summaryRows.push({
            icon: Sparkles,
            label: t('wrapped_aura_reason_top_genre', {
              genre: topGenre.name,
              count: topGenre.count,
            }),
            value: formatInt(topGenre.count, lang),
          });
        }

        if (topCreator) {
          summaryRows.push({
            icon: Award,
            label: t('wrapped_slide_creators'),
            value: `${topCreator.name} · ${formatInt(topCreator.count, lang)}`,
          });
        }

        if (topPlatform) {
          summaryRows.push({
            icon: Globe,
            label: t('wrapped_slide_platforms'),
            value: `${topPlatform.name.toUpperCase()} · ${formatInt(
              topPlatform.count,
              lang
            )}`,
          });
        }

        if (insights.rankedTop3.length > 0) {
          summaryRows.push({
            icon: Trophy,
            label: t('wrapped_slide_top'),
            value: insights.rankedTop3.map((i) => i.title).join(' · '),
          });
        }

        if (insights.notesCount > 0) {
          summaryRows.push({
            icon: NotebookPen,
            label: t('wrapped_slide_notes'),
            value: `${formatInt(insights.notesCount, lang)} · ${formatInt(
              insights.notesChars,
              lang
            )} ${t('wrapped_notes_chars')}`,
          });
        }

        if (insights.remindersCount > 0) {
          summaryRows.push({
            icon: Bell,
            label: t('wrapped_slide_reminders'),
            value: formatInt(insights.remindersCount, lang),
          });
        }

        if (insights.totalFavorites > 0) {
          summaryRows.push({
            icon: Heart,
            label: t('wrapped_label_favorites'),
            value: formatInt(insights.totalFavorites, lang),
          });
        }

        if (insights.totalRanked > 0) {
          summaryRows.push({
            icon: ListChecks,
            label: t('wrapped_label_ranked'),
            value: formatInt(insights.totalRanked, lang),
          });
        }

        return (
          <div className="max-w-lg w-full mx-auto space-y-4">
            <div className="text-center space-y-2">
              <p className="wrapped-reveal text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)]">
                {t('wrapped_slide_aura')}
              </p>
              <Sparkles
                size={28}
                className="wrapped-hit mx-auto text-[var(--primary)]"
              />
              <h3 className="wrapped-hit wrapped-delay-2 text-2xl font-bold text-[var(--wrapped-text-strong)]">
                {t(aura.nameKey)}
              </h3>
              <p className="wrapped-reveal wrapped-delay-3 text-sm text-[var(--wrapped-text-muted)]">
                {t('wrapped_aura_reason_ratio', {
                  count: insights.totalAdded,
                  year,
                })}
              </p>
            </div>

            <div className="wrapped-reveal wrapped-delay-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {summaryRows.map((row, idx) => {
                const Icon = row.icon;
                return (
                  <div
                    key={`${row.label}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] px-3.5 py-2.5"
                  >
                    <span className="flex items-center gap-2 min-w-0 text-xs text-[var(--wrapped-text-muted)]">
                      <Icon
                        size={14}
                        className="text-[var(--primary)] shrink-0"
                      />
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-[var(--wrapped-text-strong)] text-right truncate max-w-[55%]">
                      {row.value}
                    </span>
                  </div>
                );
              })}
            </div>

            {insights.habits.length > 0 && (
              <div className="wrapped-reveal wrapped-delay-4 space-y-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--wrapped-text-muted)] text-center">
                  {t('wrapped_slide_habits')}
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {insights.habits.slice(0, 6).map((h) => (
                    <span
                      key={h.id}
                      className="rounded-none bg-[var(--wrapped-card-bg)] border border-[var(--wrapped-card-border)] px-2.5 py-1 text-xs font-medium text-[var(--wrapped-text-strong)]"
                    >
                      {t(h.titleKey)} · {h.stat}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="wrapped-reveal wrapped-delay-5 pt-1">
              <Button
                variant="secondary"
                onClick={onClose}
                className="w-full !py-3.5 rounded-none"
              >
                {t('wrapped_finish')}
              </Button>
            </div>
          </div>
        );
      },
    });

    return list;
  }, [insights, aura, lang, t, year, onClose]);

  useEffect(() => {
    if (currentStep >= slides.length) {
      setCurrentStep(Math.max(0, slides.length - 1));
    }
  }, [slides.length, currentStep]);

  const next = useCallback(() => {
    setDirection('right');
    setCurrentStep((s) => Math.min(slides.length - 1, s + 1));
  }, [slides.length]);

  const prev = useCallback(() => {
    setDirection('left');
    setCurrentStep((s) => Math.max(0, s - 1));
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [next, prev, onClose]);

  const touchStartX = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(dx) > 50) {
      if (dx < 0) next();
      else prev();
    }
    touchStartX.current = null;
  };

  const handleScreenClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('button, a, input, textarea, select, [data-no-nav]')
    ) {
      return;
    }
    const x = e.clientX;
    const w = window.innerWidth;
    if (x < w / 3) {
      prev();
    } else if (x > (w * 2) / 3) {
      next();
    }
  };

  const handleShare = async () => {
    const text = `${t('wrapped_share_text', {
      year,
      aura: t(aura.nameKey),
    })}\n${formatDecimal(insights.hoursSpent, lang, 1)} h · ${formatInt(
      insights.totalAdded,
      lang
    )} ${t('wrapped_label_added')}`;

    const nav = navigator as Navigator & {
      share?: (data: ShareData) => Promise<void>;
    };
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title: `Akasha Wrapped ${year}`, text });
        return;
      } catch {
        // fall through
      }
    }
    const ok = await copyTextToClipboard(text);
    showToast(ok ? t('texte-copie-pour-flex-sur-tes-reseaux') : t('erreur'));
  };

  const handleExportImage = async () => {
    try {
      setIsExporting(true);
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Fond dégradé sombre + aura 3 rubans (palette de l'aura gagnante)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#0b0710');
      bgGrad.addColorStop(0.55, '#0a0a0a');
      bgGrad.addColorStop(1, '#050506');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const drawRibbon = (
        cx: number,
        cy: number,
        rx: number,
        ry: number,
        color: string,
        alpha: number
      ) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(cx, cy);
        ctx.rotate(-0.22);
        ctx.scale(1, ry / rx);
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
      };

      drawRibbon(W * 0.22, H * 0.14, W * 0.55, H * 0.2, aura.palette.aurora1, 0.72);
      drawRibbon(W * 0.82, H * 0.12, W * 0.48, H * 0.18, aura.palette.aurora2, 0.62);
      drawRibbon(W * 0.55, H * 0.26, W * 0.4, H * 0.16, aura.palette.aurora3, 0.56);

      // 2. Grain / voile subtil
      ctx.save();
      ctx.globalAlpha = 0.05;
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(
          Math.random() * W,
          Math.random() * H,
          1.2,
          1.2
        );
      }
      ctx.restore();

      const pad = 72;
      const fontHead = (px: number, weight = 800) =>
        `${weight} ${px}px Inter, system-ui, -apple-system, sans-serif`;
      const fontMono = (px: number) =>
        `600 ${px}px "JetBrains Mono", ui-monospace, monospace`;

      // 3. Header éditorial
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = fontHead(26, 700);
      ctx.fillText(`AKASHA WRAPPED`, pad, pad + 18);

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = fontHead(18, 500);
      ctx.fillText(String(year), pad + 310, pad + 18);

      // Ligne fine
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(pad, pad + 38, W - pad * 2, 1);

      // 4. Bloc aura
      const auraY = pad + 86;
      ctx.fillStyle = aura.palette.aurora1;
      ctx.fillRect(pad, auraY, 6, 54);

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = fontHead(14, 600);
      ctx.fillText(t('wrapped_slide_aura').toUpperCase(), pad + 22, auraY + 16);

      ctx.fillStyle = '#ffffff';
      ctx.font = fontHead(44, 800);
      ctx.fillText(t(aura.nameKey), pad + 22, auraY + 54);

      // 5. Chiffre héros
      const heroY = auraY + 190;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = fontHead(160, 800);
      ctx.fillText(
        formatDecimal(insights.hoursSpent, lang, 1),
        pad,
        heroY
      );
      const heroWidth = ctx.measureText(
        formatDecimal(insights.hoursSpent, lang, 1)
      ).width;
      ctx.font = fontHead(48, 600);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillText('h', pad + heroWidth + 12, heroY);

      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = fontHead(20, 500);
      ctx.fillText(
        `${formatInt(insights.totalAdded, lang)} ${t(
          'wrapped_label_added'
        )}  ·  ${formatInt(insights.totalCompleted, lang)} ${t(
          'wrapped_label_completed'
        )}  ·  ${insights.equivalentDays} ${t('wrapped_label_days')}`,
        pad,
        heroY + 44
      );

      // 6. Grille 2 × 3 de stats
      const gridTop = heroY + 96;
      const cellW = (W - pad * 2 - 18) / 2;
      const cellH = 108;
      const gap = 18;

      const stats: { label: string; value: string; accent: string }[] = [
        {
          label: t('wrapped_label_episodes'),
          value: formatInt(insights.videoEpisodes, lang),
          accent: '#fb923c',
        },
        {
          label: t('wrapped_label_chapters'),
          value: formatInt(insights.readChapters, lang),
          accent: '#a78bfa',
        },
      ];
      if (insights.favoriteType) {
        stats.push({
          label: t('wrapped_slide_formats'),
          value: `${formatLabelFor(insights.favoriteType.type, t)} · ${formatInt(
            insights.favoriteType.count,
            lang
          )}`,
          accent: '#fb7185',
        });
      }
      if (insights.topGenres[0]) {
        stats.push({
          label: t('wrapped_aura_reason_top_genre', {
            genre: insights.topGenres[0].name,
            count: insights.topGenres[0].count,
          }),
          value: formatInt(insights.topGenres[0].count, lang),
          accent: '#34d399',
        });
      }
      if (insights.topCreator) {
        stats.push({
          label: t('wrapped_slide_creators'),
          value: `${insights.topCreator.name}`,
          accent: '#fbbf24',
        });
      }
      if (insights.topPlatform) {
        stats.push({
          label: t('wrapped_slide_platforms'),
          value: insights.topPlatform.name.toUpperCase(),
          accent: '#38bdf8',
        });
      }

      const visibleStats = stats.slice(0, 6);

      visibleStats.forEach((s, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = pad + col * (cellW + gap);
        const y = gridTop + row * (cellH + gap);

        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(x, y, cellW, cellH);
        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);

        ctx.fillStyle = s.accent;
        ctx.fillRect(x, y, 4, cellH);

        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = fontHead(13, 600);
        ctx.fillText(s.label.toUpperCase(), x + 18, y + 30);

        ctx.fillStyle = '#ffffff';
        ctx.font = fontHead(28, 800);
        ctx.fillText(s.value, x + 18, y + 78);
      });

      // 7. Habitudes (chips)
      const habitsTop =
        gridTop +
        Math.ceil(visibleStats.length / 2) * (cellH + gap) +
        14;
      if (insights.habits.length > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = fontHead(13, 600);
        ctx.fillText(t('wrapped_slide_habits').toUpperCase(), pad, habitsTop);

        let chipX = pad;
        let chipY = habitsTop + 18;
        ctx.font = fontHead(14, 600);
        insights.habits.slice(0, 4).forEach((h) => {
          const label = `${t(h.titleKey)} · ${h.stat}`;
          const tw = ctx.measureText(label).width;
          const cw = tw + 28;
          if (chipX + cw > W - pad) {
            chipX = pad;
            chipY += 40;
          }
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(chipX, chipY, cw, 30);
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.strokeRect(chipX + 0.5, chipY + 0.5, cw - 1, 29);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillText(label, chipX + 14, chipY + 20);
          chipX += cw + 10;
        });
      }

      // 8. Footer
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(pad, H - pad - 46, W - pad * 2, 1);

      ctx.fillStyle = '#ce4257';
      ctx.font = fontMono(14);
      ctx.fillText('AKASHA', pad, H - pad - 14);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = fontHead(13, 500);
      ctx.fillText(
        `getakasha.vercel.app · ${year}`,
        W - pad,
        H - pad - 14
      );

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `akasha-wrapped-${year}.png`;
      a.click();
    } finally {
      setIsExporting(false);
    }
  };

  const safeStep = Math.min(currentStep, slides.length - 1);
  const slide = slides[safeStep];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col cursor-pointer select-none"
      style={{
        backgroundColor: 'var(--bg-base)',
        backgroundImage:
          'linear-gradient(180deg, var(--wrapped-bg-top) 0%, var(--wrapped-bg-bottom) 100%)',
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={handleScreenClick}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden z-0"
        style={
          {
            '--wrapped-aura-1': aura.palette.aurora1,
            '--wrapped-aura-2': aura.palette.aurora2,
            '--wrapped-aura-3': aura.palette.aurora3,
          } as React.CSSProperties
        }
      >
        <div
          className="wrapped-aura-breathe absolute -top-24 left-[6%] w-[52%] h-[240px] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 40% 40%, var(--wrapped-aura-1) 0%, transparent 70%)',
            filter: 'blur(90px)',
            opacity: 'var(--wrapped-aura-opacity-1)',
            mixBlendMode:
              'var(--wrapped-aura-blend)' as React.CSSProperties['mixBlendMode'],
          }}
        />
        <div
          className="absolute -top-16 right-[4%] w-[48%] h-[220px] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, var(--wrapped-aura-2) 0%, transparent 70%)',
            filter: 'blur(96px)',
            opacity: 'var(--wrapped-aura-opacity-2)',
            mixBlendMode:
              'var(--wrapped-aura-blend)' as React.CSSProperties['mixBlendMode'],
          }}
        />
        <div
          className="absolute top-24 left-[30%] w-[40%] h-[200px] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, var(--wrapped-aura-3) 0%, transparent 70%)',
            filter: 'blur(84px)',
            opacity: 'var(--wrapped-aura-opacity-3)',
            mixBlendMode:
              'var(--wrapped-aura-blend)' as React.CSSProperties['mixBlendMode'],
          }}
        />
      </div>

      <header className="relative z-10 flex items-center justify-between px-4 sm:px-6 pt-4 pb-2 max-w-3xl mx-auto w-full">
        <button
          type="button"
          onClick={handleShare}
          className="h-9 px-3 rounded-none bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-main)] text-xs font-medium flex items-center gap-1.5 transition-transform active:scale-95"
        >
          <Share size={14} />
          {t('partager')}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportImage()}
            disabled={isExporting}
            className="h-9 w-9 rounded-none bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-main)] flex items-center justify-center transition-transform active:scale-95"
            aria-label={t('wrapped_export_image')}
            title={t('wrapped_export_image')}
          >
            {isExporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Download size={14} />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('wrapped_close')}
            title={t('wrapped_close')}
            className="h-9 w-9 rounded-full bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-main)] flex items-center justify-center transition-transform active:scale-95"
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>
      </header>

      <div className="relative z-10 flex gap-1.5 w-full max-w-3xl mx-auto px-4 sm:px-6">
        {slides.map((_, idx) => (
          <div
            key={idx}
            className="h-1 flex-1 bg-[var(--border-color)]/60 rounded-none overflow-hidden"
          >
            <div
              className={`h-full bg-[var(--primary)] transition-all duration-500 ease-out ${
                idx === currentStep ? 'wrapped-active-dot' : ''
              }`}
              style={{ width: idx <= currentStep ? '100%' : '0%' }}
            />
          </div>
        ))}
      </div>

      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-4 sm:px-6 py-6 overflow-y-auto custom-scrollbar">
        <div
          key={slide.id}
          className={`w-full ${
            direction === 'right'
              ? 'wrapped-step-right'
              : 'wrapped-step-left'
          }`}
        >
          {slide.render()}
        </div>
      </div>

      <div className="relative z-10 max-w-3xl mx-auto w-full px-4 sm:px-6 pointer-events-none">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)] pb-3">
          <span className="flex items-center gap-1.5">
            <ChevronLeft size={12} />
            {t('wrapped_previous')}
          </span>
          <span className="tabular-nums normal-case">
            {safeStep + 1} / {slides.length}
          </span>
          <span className="flex items-center gap-1.5">
            {t('wrapped_next')}
            <ChevronRight size={12} />
          </span>
        </div>
      </div>

      <footer className="relative z-10 max-w-3xl mx-auto w-full px-4 sm:px-6 pb-6 pt-1 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={prev}
          disabled={safeStep === 0}
          className="h-10 px-4 rounded-none bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] border border-[var(--card-border)] text-[var(--text-main)] text-sm font-medium flex items-center gap-1.5 disabled:opacity-30 transition-transform active:scale-95"
        >
          <ChevronLeft size={16} />
          {t('wrapped_previous')}
        </button>

        <button
          type="button"
          onClick={next}
          disabled={safeStep === slides.length - 1}
          className="h-10 px-4 rounded-none bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-sm font-semibold flex items-center gap-1.5 disabled:opacity-30 transition-transform active:scale-95"
        >
          {t('wrapped_next')}
          <ChevronRight size={16} />
        </button>
      </footer>

      {shareToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-none bg-[var(--panel-bg)] border border-[var(--card-border)] text-xs font-medium text-[var(--text-main)] shadow-lg">
          {shareToast}
        </div>
      )}
    </div>
  );
};