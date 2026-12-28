import { TMDB_API_KEY } from '../config/env';
import type { MediaItem } from '../types/media';

const inferTmdbStatus = (item: any): string => {
  if (item.status) return String(item.status);
  const rawDate = item.release_date || item.first_air_date;
  if (!rawDate) return '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.getTime() > Date.now() ? 'Planned' : 'Released';
};

export const fetchTMDB = async (
  query: string,
  lang: 'fr' | 'en'
): Promise<MediaItem[]> => {
  if (!TMDB_API_KEY || TMDB_API_KEY === 'VOTRE_TMDB_API_KEY_ICI') return [];
  if (!query.trim()) return [];

  const apiLang = lang === 'fr' ? 'fr-FR' : 'en-US';
  const res = await fetch(
    `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(
      query
    )}&language=${apiLang}&include_adult=true`
  );
  if (!res.ok) return [];

  const data = await res.json();
  return (data.results || [])
    .filter((item: any) => item.media_type === 'movie' || item.media_type === 'tv')
    .map((item: any) => {
      const rawDate = String(item.release_date || item.first_air_date || '');
      const year = rawDate ? rawDate.split('-')[0] : 'N/A';
      return {
        id: String(item.id),
        source: 'tmdb',
        title: String(item.title || item.name || 'Titre inconnu'),
        cover: item.poster_path
          ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
          : null,
        type: item.media_type,
        year,
        description: String(item.overview || 'Aucune description disponible.'),
        totalEpisodes: item.media_type === 'movie' ? 1 : null,
        isAiring: false,
        isAdult: item.adult === true,
        prod_status: inferTmdbStatus(item),
      } satisfies MediaItem;
    });
};

export const fetchTrendingTMDB = async (
  lang: 'fr' | 'en'
): Promise<MediaItem[]> => {
  if (!TMDB_API_KEY || TMDB_API_KEY === 'VOTRE_TMDB_API_KEY_ICI') return [];

  const apiLang = lang === 'fr' ? 'fr-FR' : 'en-US';
  const res = await fetch(
    `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_API_KEY}&language=${apiLang}`
  );
  if (!res.ok) return [];

  const data = await res.json();
  return (data.results || [])
    .filter((item: any) => item.media_type === 'movie' || item.media_type === 'tv')
    .map((item: any) => {
      const rawDate = String(item.release_date || item.first_air_date || '');
      const year = rawDate ? rawDate.split('-')[0] : 'N/A';
      return {
        id: String(item.id),
        source: 'tmdb',
        title: String(item.title || item.name || 'Titre inconnu'),
        cover: item.poster_path
          ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
          : null,
        type: item.media_type,
        year,
        description: String(item.overview || ''),
        totalEpisodes: item.media_type === 'movie' ? 1 : null,
        isAiring: false,
        isAdult: item.adult === true,
        prod_status: inferTmdbStatus(item),
      } satisfies MediaItem;
    });
};