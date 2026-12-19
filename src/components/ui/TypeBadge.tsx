import {
  Book,
  BookOpen,
  Film,
  Flame,
  PenTool,
  PlayCircle,
  Tv,
  Video,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useLang } from '../../contexts/LangContext';

interface TypeBadgeProps {
  type: string;
}

interface BadgeConfig {
  color: string;
  icon: LucideIcon;
  label: string;
}

export const TypeBadge = ({ type }: TypeBadgeProps) => {
  const { t } = useLang();

  const config: Record<string, BadgeConfig> = {
    movie: {
      color:
        'bg-rose-500/20 text-rose-500 border border-rose-500/20',
      icon: Film,
      label: t('type_movie'),
    },
    tv: {
      color:
        'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20',
      icon: Tv,
      label: t('type_tv'),
    },
    anime: {
      color:
        'bg-orange-500/20 text-orange-600 dark:text-orange-400 border border-orange-500/20',
      icon: PlayCircle,
      label: t('type_anime'),
    },
    manga: {
      color:
        'bg-teal-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/20',
      icon: BookOpen,
      label: t('type_manga'),
    },
    webtoon: {
      color:
        'bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20',
      icon: Flame,
      label: t('type_webtoon'),
    },
    book: {
      color:
        'bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/20',
      icon: Book,
      label: t('type_book'),
    },
    youtube: {
      color:
        'bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20',
      icon: Video,
      label: 'YouTube',
    },
    manual: {
      color:
        'bg-gray-500/20 text-gray-500 border border-gray-500/20',
      icon: PenTool,
      label: t('manual'),
    },
  };

  const current = config[type] ?? config.movie;
  const Icon = current.icon;

  return (
    <span
      className={`flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-1 rounded-md font-bold backdrop-blur-md ${current.color}`}
    >
      <Icon size={12} strokeWidth={3} /> {current.label}
    </span>
  );
};