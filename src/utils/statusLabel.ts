import type { TFunction } from 'i18next';

export const mapStatusToLabel = (
  status: string | undefined,
  t: TFunction
): string => {
  if (!status) return t('statut-inconnu');
  const s = status.toLowerCase();
  if (s === 'completed' || s === 'finished' || s === 'ended' || s === 'released') {
    return t('termine');
  }
  if (
    s === 'ongoing' ||
    s === 'releasing' ||
    s === 'returning series' ||
    s === 'in production'
  ) {
    return t('statut-en-production');
  }
  if (s === 'planned' || s === 'post production' || s === 'not_yet_released') {
    return t('a-venir');
  }
  if (s === 'canceled' || s === 'cancelled') {
    return t('statut-annulee');
  }
  return t('statut-inconnu');
};

export const getStatusColorClasses = (status: string | undefined): string => {
  if (!status) return 'bg-[var(--border-color)] text-[var(--text-main)]';
  const s = status.toLowerCase();

  if (
    s === 'ongoing' ||
    s === 'releasing' ||
    s === 'returning series' ||
    s === 'in production'
  ) {
    return 'bg-[var(--primary)] text-white';
  }
  if (s === 'planned' || s === 'post production' || s === 'not_yet_released') {
    return 'bg-amber-500 text-black';
  }
  if (s === 'canceled' || s === 'cancelled') {
    return 'bg-red-600 text-white';
  }
  if (s === 'completed' || s === 'finished' || s === 'ended' || s === 'released') {
    return 'bg-emerald-600 text-white';
  }
  return 'bg-[var(--border-color)] text-[var(--text-main)]';
};