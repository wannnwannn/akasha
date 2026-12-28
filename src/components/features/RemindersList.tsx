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

  const handleCancelReminder = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    onUpdate(id, { reminder_day: null, reminder_time: null });
  };

  if (itemsWithDates.length === 0) {
    return (
      <div className="text-center py-16 px-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-2)]/50">
        <BellOff className="mx-auto mb-4 text-[var(--list-accent)]/50" size={44} />
        <h3 className="text-base font-black text-[var(--text-main)] mb-1">
          {t('aucun-rappel-actif')}
        </h3>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
          {t(
            'vous-pouvez-configurer-des-alertes-push-sur-chaque-oeuvre-pour-etre-notifie-de-la-sortie-des-nouveaux-episodes-ou-chapitres'
          )}
        </p>
      </div>
    );
  }

  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';

  return (
    <div className="flex flex-col gap-2.5">
      {itemsWithDates.map((item) => {
        const isToday =
          item._nextDate.toDateString() === new Date().toDateString();
        const dateFormatted = new Intl.DateTimeFormat(locale, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(item._nextDate);
        const timeFormatted = item.reminder_time || '00:00';

        return (
          <div
            key={item.id}
            onClick={() => onSelect(item)}
            className="group cursor-pointer bg-[var(--surface-2)] border border-[var(--border-subtle)] hover:border-[var(--list-accent)]/50 rounded-xl p-3 flex items-center gap-3.5 transition-all duration-200 hover:bg-[var(--surface-hover)]"
          >
            <div className="w-[52px] h-[74px] shrink-0 rounded-lg overflow-hidden bg-[var(--surface-3)] border border-[var(--border-subtle)]">
              {item.cover_url ? (
                <img
                  src={String(item.cover_url)}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <BookOpen
                  className="text-[var(--text-faint)] m-auto h-full"
                  size={20}
                />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="mb-1">
                <TypeBadge type={String(item.type)} />
              </div>
              <h3 className="font-extrabold text-sm text-[var(--text-main)] truncate tracking-tight">
                {item.title}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                {item.description || t('appuyez-pour-voir-les-details')}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0 pl-2">
              <div className="text-right">
                <div
                  className={`text-base sm:text-lg font-black font-mono tabular-nums leading-none ${
                    isToday ? 'text-[var(--list-accent)]' : 'text-[var(--text-main)]'
                  }`}
                >
                  {timeFormatted}
                </div>
                <div
                  className={`text-[10px] font-bold uppercase tracking-wider mt-1 ${
                    isToday
                      ? 'text-[var(--list-accent)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {isToday ? t('aujourdhui') : dateFormatted}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => handleCancelReminder(e, item.id)}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 transition-colors active:scale-90"
                title={t('annuler')}
              >
                <X size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};