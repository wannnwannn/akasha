import type { LibraryFilterTab } from '../types/media';

export interface StatusConfigItem {
  labelKey: string;
  containerBg: string;
  containerBorder: string;
  tabActive: string;
  tabInactive: string;
}

export const STATUS_CONFIG: Record<LibraryFilterTab, StatusConfigItem> = {
  favorites: {
    labelKey: 'status_favorites',
    containerBg: 'bg-[var(--panel-bg)]',
    containerBorder: 'border-rose-500',
    tabActive:
      'bg-[var(--panel-bg)] text-[var(--text-main)] border-t-2 border-rose-500 border-x border-rose-500',
    tabInactive:
      'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-rose-500 border-t-2 border-transparent border-b border-b-[var(--border-color)]',
  },
  watching: {
    labelKey: 'status_watching',
    containerBg: 'bg-[var(--panel-bg)]',
    containerBorder: 'border-[var(--primary)]',
    tabActive:
      'bg-[var(--panel-bg)] text-[var(--text-main)] border-t-2 border-[var(--primary)] border-x border-[var(--primary)]',
    tabInactive:
      'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-main)] border-t-2 border-transparent border-b border-b-[var(--border-color)]',
  },
  planning: {
    labelKey: 'status_planning',
    containerBg: 'bg-[var(--panel-bg)]',
    containerBorder: 'border-[var(--border-color)]',
    tabActive:
      'bg-[var(--panel-bg)] text-[var(--text-main)] border-t-2 border-indigo-500 border-x border-[var(--border-color)]',
    tabInactive:
      'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-main)] border-t-2 border-transparent border-b border-b-[var(--border-color)]',
  },
  completed: {
    labelKey: 'status_completed',
    containerBg: 'bg-[var(--panel-bg)]',
    containerBorder: 'border-[var(--border-color)]',
    tabActive:
      'bg-[var(--panel-bg)] text-[var(--text-main)] border-t-2 border-emerald-500 border-x border-[var(--border-color)]',
    tabInactive:
      'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-main)] border-t-2 border-transparent border-b border-b-[var(--border-color)]',
  },
  on_hold: {
    labelKey: 'status_on_hold',
    containerBg: 'bg-[var(--panel-bg)]',
    containerBorder: 'border-[var(--border-color)]',
    tabActive:
      'bg-[var(--panel-bg)] text-[var(--text-main)] border-t-2 border-amber-500 border-x border-[var(--border-color)]',
    tabInactive:
      'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-main)] border-t-2 border-transparent border-b border-b-[var(--border-color)]',
  },
  reminders: {
    labelKey: 'status_reminders',
    containerBg: 'bg-[var(--bg-base)]',
    containerBorder: 'border-transparent',
    tabActive:
      'bg-amber-500/10 text-amber-600 dark:text-amber-500 border-t-2 border-amber-500 border-x border-amber-500/30',
    tabInactive:
      'bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-amber-500 border-t-2 border-transparent border-b border-b-[var(--border-color)]',
  },
};