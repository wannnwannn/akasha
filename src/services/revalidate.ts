import { TMDB_API_KEY } from '../config/env';
import type { DetailItem, LibraryItem } from '../types/media';

export const revalidateMediaDetails = async (
  item: DetailItem,
  lang: 'fr' | 'en'
): Promise<Partial<LibraryItem> | null> => {
  if (item.source === 'manual') return null;

  const targetId = 'media_id' in item ? item.media_id : item.id;
  const apiLang = lang === 'fr' ? 'fr-FR' : 'en-US';

  try {
    if (item.source === 'tmdb') {
      const tmdbType = item.type === 'movie' ? 'movie' : 'tv';
      const res = await fetch(
        `https://api.themoviedb.org/3/${tmdbType}/${targetId}?api_key=${TMDB_API_KEY}&language=${apiLang}&append_to_response=credits`
      );
      if (!res.ok) return null;

      const data = await res.json();
      let creator: string | undefined;

      if (item.type === 'movie' && data.credits?.crew) {
        creator = data.credits.crew.find((c: any) => c.job === 'Director')?.name;
      } else if (item.type === 'tv' && data.created_by?.length > 0) {
        creator = data.created_by[0].name;
      }

      return {
        description: String(data.overview || ''),
        total_episodes:
          item.type === 'tv' ? data.number_of_episodes ?? null : 1,
        genres: Array.isArray(data.genres)
          ? data.genres.map((g: any) => String(g.name))
          : [],
        runtime:
          item.type === 'movie'
            ? data.runtime || 0
            : data.episode_run_time?.[0] || 0,
        prod_status: data.status ? String(data.status) : undefined,
        creator: creator
          ? String(creator)
          : item.creator
          ? String(item.creator)
          : undefined,
      };
    }

    if (item.source === 'anilist') {
      const numericId = parseInt(targetId, 10);
      if (Number.isNaN(numericId)) return null;

      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `query ($id: Int) {
            Media(id: $id) {
              description
              episodes
              status
              genres
              duration
              studios(isMain: true) { nodes { name } }
            }
          }`,
          variables: { id: numericId },
        }),
      });
      if (!res.ok) return null;

      const data = await res.json();
      const media = data?.data?.Media;
      if (!media) return null;

      return {
        description: String((media.description || '').replace(/<[^>]*>?/gm, '')),
        total_episodes: media.episodes || ('total_episodes' in item ? item.total_episodes : null),
        genres: Array.isArray(media.genres) ? media.genres : [],
        runtime: media.duration || undefined,
        prod_status: media.status ? String(media.status) : undefined,
        creator: media.studios?.nodes?.[0]?.name
          ? String(media.studios.nodes[0].name)
          : item.creator
          ? String(item.creator)
          : undefined,
      };
    }
  } catch {
    return null;
  }

  return null;
};