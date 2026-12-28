import type { MediaItem } from '../types/media';

export const fetchShikimori = async (query: string): Promise<MediaItem[]> => {
  if (!query.trim()) return [];
  const res = await fetch(
    `https://shikimori.io/api/mangas?search=${encodeURIComponent(query)}&limit=10`
  );
  if (!res.ok) return [];

  const data = await res.json();
  if (!Array.isArray(data)) return [];

  return data.map((item: any) => {
    const status = String(item.status || '').toLowerCase();
    const prod_status =
      status === 'ongoing'
        ? 'RELEASING'
        : status === 'anons'
        ? 'NOT_YET_RELEASED'
        : status === 'paused'
        ? 'HIATUS'
        : status === 'discontinued'
        ? 'CANCELLED'
        : status === 'released'
        ? 'FINISHED'
        : '';

    return {
      id: String(item.id),
      source: 'shikimori',
      title: String(item.name || item.russian || 'Titre inconnu'),
      cover: item.image?.original
        ? `https://shikimori.io${item.image.original}`
        : null,
      type: item.kind === 'manhwa' ? 'webtoon' : 'manga',
      year: item.aired_on ? String(item.aired_on).split('-')[0] : 'N/A',
      description: 'Aucune description disponible.',
      totalEpisodes: item.volumes || item.chapters || null,
      isAiring: status === 'ongoing',
      isAdult: false,
      prod_status,
    } satisfies MediaItem;
  });
};