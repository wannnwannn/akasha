import type { DetailItem, LibraryItem } from '../types/media';

export const getNormalizedTotal = (item: DetailItem): number | null => {
  if ('total_episodes' in item && item.total_episodes != null) {
    return item.total_episodes;
  }
  if ('totalEpisodes' in item && item.totalEpisodes != null) {
    return item.totalEpisodes;
  }
  return null;
};

export const getTrueProgress = (item: LibraryItem): number => {
  const rewatches = item.rewatch_count || 0;
  const totalEps = item.total_episodes || item.progress || 0;
  return (item.progress || 0) + rewatches * totalEps;
};