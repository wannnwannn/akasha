import { useMemo } from 'react';
import { BellOff, BookOpen, X } from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';
import { getNextOccurrence } from '../../utils/getNextOccurrence';
import { TypeBadge } from '../ui/TypeBadge';

interface RemindersListProps {
  items: LibraryItem[];
  onUpdate: (id: string, updates: Partial<LibraryItem>) => void;
  onSelect: (item: LibraryItem) => void;
}

type ItemWithDate = LibraryItem & { _nextDate: Date };

export const RemindersList = ({
  items,
  onUpdate,
  onSelect,
}: RemindersListProps) => {
  const { t, lang } = useLang();

  const itemsWithDates = useMemo<ItemWithDate[]>(() => {
    return items
      .map((item) => ({
        ...item,
        _nextDate: getNextOccurrence(item.reminder_day, item.reminder_time),
      }))
      .filter((item): item is ItemWithDate => item._nextDate !== null)
      .sort((a, b) => a._nextDate.getTime() - b._nextDate.getTime());
  }, [items]);

  const handleCancelReminder = (
    e: React.MouseEvent,
    id: string
  ) => {
    e.stopPropagation();
    onUpdate(id, { reminder_day: null, reminder_time: null });
  };

  if (itemsWithDates.length === 0) {
    return (
      <div className="text-center py-20 text-[var(--text-muted)] animate-in fade-in">
        <BellOff className="mx-auto mb-6 opacity-30" size={64} />
        <h2 className="text-xl font-black text-[var(--text-main)] mb-2">
          {t('aucun-rappel-actif')}
        </h2>
        <p className="text-sm font-medium max-w-md mx-auto">
          {t(
            'vous-pouvez-configurer-des-alertes-push-sur-chaque-oeuvre-pour-etre-notifie-de-la-sortie-des-nouveaux-episodes-ou-chapitres'
          )}
        </p>
      </div>
    );
  }

  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';

  return (
    <div className="space-y-3 animate-in fade-in duration-500">
      {itemsWithDates.map((item) => {
        const isToday =
          item._nextDate.toDateString() === new Date().toDateString();
        const dateFormatted = new Intl.DateTimeFormat(locale, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }).format(item._nextDate);
        const timeFormatted = item.reminder_time || '00:00';

        return (
          <div
            key={item.id}
            onClick={() => onSelect(item)}
            className="group cursor-pointer bg-[var(--panel-bg)] border border-[var(--border-color)] hover:border-amber-500/50 rounded-2xl p-4 flex items-center gap-4 transition-all shadow-sm hover:shadow-md"
          >
            <div className="w-16 sm:w-20 aspect-[2/3] shrink-0 relative bg-[var(--bg-base)] rounded-lg overflow-hidden border border-[var(--border-color)] shadow-sm">
              {item.cover_url ? (
                <img
                  src={String(item.cover_url)}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen
                  className="text-[var(--text-muted)] m-auto h-full"
                  size={24}
                />
              )}
            </div>

            <div className="flex flex-col min-w-0 flex-grow justify-center">
              <div>
                <TypeBadge type={String(item.type)} />
              </div>
              <h3 className="font-bold text-[var(--text-main)] text-sm sm:text-base line-clamp-1 mt-1.5">
                {String(item.title)}
              </h3>
              <p className="text-xs text-[var(--text-muted)] font-medium mt-1 truncate max-w-[200px]">
                {String(item.description) ||
                  t('appuyez-pour-voir-les-details')}
              </p>
            </div>

            <div className="flex flex-col items-end shrink-0 pl-4 border-l border-[var(--border-color)]">
              <div
                className={`text-2xl sm:text-3xl font-black tracking-tighter leading-none ${
                  isToday ? 'text-amber-500' : 'text-[var(--text-main)]'
                }`}
              >
                {timeFormatted}
              </div>
              <div
                className={`text-[10px] sm:text-xs font-bold uppercase tracking-widest mt-1 ${
                  isToday ? 'text-amber-600' : 'text-[var(--text-muted)]'
                }`}
              >
                {isToday ? t('aujourdhui') : dateFormatted}
              </div>
              <button
                type="button"
                onClick={(e) => handleCancelReminder(e, item.id)}
                className="mt-3 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold text-red-500 bg-red-500/10 px-2 py-1 rounded border border-red-500/20 flex items-center gap-1"
              >
                <X size={12} /> {t('annuler')}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};