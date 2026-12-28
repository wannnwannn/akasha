import type { LibraryFilterTab } from '../types/media';

export type DashboardMode = LibraryFilterTab | 'ranking';

export interface ListPalette {
  rgb: string;
  accent: string;
  accentHover: string;
  soft: string;
  border: string;
  aurora1: string;
  aurora2: string;
  aurora3: string;
}

export const LIST_PALETTES: Record<DashboardMode, ListPalette> = {
  watching: {
    rgb: '206, 66, 87',
    accent: '#ce4257',
    accentHover: '#e05268',
    soft: 'rgba(206, 66, 87, 0.14)',
    border: 'rgba(206, 66, 87, 0.45)',
    aurora1: '#e11d48',
    aurora2: '#9333ea',
    aurora3: '#fb7185',
  },
  favorites: {
    rgb: '244, 63, 94',
    accent: '#f43f5e',
    accentHover: '#fb7185',
    soft: 'rgba(244, 63, 94, 0.14)',
    border: 'rgba(244, 63, 94, 0.45)',
    aurora1: '#f43f5e',
    aurora2: '#ec4899',
    aurora3: '#e11d48',
  },
  planning: {
    rgb: '37, 99, 235',
    accent: '#2563eb',
    accentHover: '#3b82f6',
    soft: 'rgba(37, 99, 235, 0.14)',
    border: 'rgba(37, 99, 235, 0.45)',
    aurora1: '#2563eb',
    aurora2: '#06b6d4',
    aurora3: '#6366f1',
  },
  completed: {
    rgb: '16, 185, 129',
    accent: '#10b981',
    accentHover: '#34d399',
    soft: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.45)',
    aurora1: '#10b981',
    aurora2: '#14b8a6',
    aurora3: '#34d399',
  },
  on_hold: {
    rgb: '245, 158, 11',
    accent: '#f59e0b',
    accentHover: '#fbbf24',
    soft: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.45)',
    aurora1: '#f59e0b',
    aurora2: '#ea580c',
    aurora3: '#fbbf24',
  },
  reminders: {
    rgb: '245, 158, 11',
    accent: '#f59e0b',
    accentHover: '#fbbf24',
    soft: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.45)',
    aurora1: '#f59e0b',
    aurora2: '#d97706',
    aurora3: '#fb7185',
  },
  ranking: {
    rgb: '234, 179, 8',
    accent: '#eab308',
    accentHover: '#facc15',
    soft: 'rgba(234, 179, 8, 0.14)',
    border: 'rgba(234, 179, 8, 0.45)',
    aurora1: '#eab308',
    aurora2: '#f59e0b',
    aurora3: '#b45309',
  },
};

export const getListPalette = (mode: DashboardMode): ListPalette =>
  LIST_PALETTES[mode] ?? LIST_PALETTES.watching;