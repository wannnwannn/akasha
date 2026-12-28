import type { MediaItem } from '../types/media';

export type AniListFeedMode = 'search' | 'upcoming' | 'airing';

export const fetchAniList = async (
  query: string,
  modeOrUpcoming: boolean | AniListFeedMode = 'search'
): Promise<MediaItem[]> => {
  const mode: AniListFeedMode =
    typeof modeOrUpcoming === 'boolean'
      ? modeOrUpcoming
        ? 'upcoming'
        : 'search'
      : modeOrUpcoming;

  const hasQuery = query.trim().length > 0;
  const statusFilter =
    mode === 'upcoming'
      ? ', status_in: [NOT_YET_RELEASED]'
      : mode === 'airing'
      ? ', status_in: [RELEASING]'
      : '';
  const sortFilter =
    mode === 'upcoming' || mode === 'airing'
      ? ', sort: POPULARITY_DESC'
      : '';
  const searchArg = hasQuery ? ', search: $search' : '';
  const varDecl = hasQuery ? '($search: String)' : '';
  const variables = hasQuery ? { search: query } : {};

  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query: `query ${varDecl} {
        Page(page: 1, perPage: 15) {
          media(type: ANIME${searchArg}${statusFilter}${sortFilter}) {
            id
            title { romaji english native }
            coverImage { large }
            format
            startDate { year }
            description
            episodes
            status
            genres
            duration
            isAdult
            studios(isMain: true) { nodes { name } }
          }
        }
      }`,
      variables,
    }),
  });
  if (!res.ok) return [];

  const data = await res.json();
  const list = data?.data?.Page?.media;
  if (!Array.isArray(list)) return [];

  return list.map((item: any) => ({
    id: String(item.id),
    source: 'anilist',
    title: String(
      item.title?.english ||
        item.title?.romaji ||
        item.title?.native ||
        'Titre inconnu'
    ),
    cover: item.coverImage?.large || null,
    type: 'anime',
    year: String(item.startDate?.year || 'N/A'),
    description: String(
      (item.description || '').replace(/<[^>]*>?/gm, '') ||
        'Aucune description disponible.'
    ),
    totalEpisodes: item.episodes || null,
    isAiring: item.status === 'RELEASING' || item.status === 'NOT_YET_RELEASED',
    genres: Array.isArray(item.genres) ? item.genres : [],
    runtime: item.duration || undefined,
    prod_status: item.status ? String(item.status) : undefined,
    isAdult: item.isAdult === true,
    creator: item.studios?.nodes?.[0]?.name || undefined,
  })) as MediaItem[];
};

export const fetchAniListManga = async (
  query: string
): Promise<MediaItem[]> => {
  if (query.length < 3) return [];

  const graphqlQuery = `
    query ($search: String) {
      Page(perPage: 10) {
        media(search: $search, type: MANGA) {
          id
          title { romaji english native }
          coverImage { large }
          seasonYear
          startDate { year }
          description
          chapters
          volumes
          status
          isAdult
        }
      }
    }
  `;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: graphqlQuery,
        variables: { search: query },
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);
    if (!res.ok) return [];

    const json = await res.json();
    const mediaList = json?.data?.Page?.media;
    if (!Array.isArray(mediaList)) return [];

    return mediaList.map((item: any) => {
      const title =
        item.title?.english ||
        item.title?.romaji ||
        item.title?.native ||
        'Titre inconnu';
      const year = item.seasonYear || item.startDate?.year || 'N/A';
      return {
        id: String(item.id),
        source: 'anilist',
        title: String(title),
        cover: item.coverImage?.large || null,
        type: 'manga',
        year: String(year),
        description: item.description
          ? String(item.description.replace(/<[^>]*>?/gm, ''))
          : 'Aucune description disponible.',
        totalEpisodes: item.chapters || item.volumes || null,
        isAiring: item.status === 'RELEASING',
        genres: [],
        prod_status: item.status ? String(item.status) : undefined,
        isAdult: item.isAdult || false,
        creator: undefined,
      } satisfies MediaItem;
    });
  } catch (error) {
    window.clearTimeout(timeoutId);
    console.error('Erreur AniList Manga API', error);
    return [];
  }
};