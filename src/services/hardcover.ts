import { supabase } from '../lib/supabase';
import type { MediaItem } from '../types/media';

export const fetchHardcover = async (query: string): Promise<MediaItem[]> => {
  if (query.length < 3) return [];

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;

  if (!token) {
    console.warn('Recherche bloquée : Utilisateur non authentifié');
    return [];
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);

  const graphqlQuery = `
    query TypesenseSearch($searchQuery: String!) {
      search(query: $searchQuery, query_type: "book") {
        results
      }
    }
  `;

  try {
    const res = await fetch('/api/hardcover', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        query: graphqlQuery,
        variables: { searchQuery: query },
      }),
      signal: controller.signal,
    });

    window.clearTimeout(timeoutId);
    if (!res.ok) return [];

    const json = await res.json();
    const hits = json?.data?.search?.results?.hits;
    if (!Array.isArray(hits)) return [];

    return hits.map((hit: any) => {
      const book = hit.document || {};
      const authors: string[] = book.author_names || [];
      const mainAuthor = authors.length > 0 ? authors[0] : undefined;
      const tags: string[] = book.tags || book.genres || [];

      const isManga = tags.some(
        (tag) =>
          typeof tag === 'string' && tag.toLowerCase().includes('manga')
      );

      return {
        id: String(book.id),
        source: 'hardcover',
        title: String(book.title || 'Titre inconnu'),
        cover: book.image?.url || book.image_url || null,
        type: isManga ? 'manga' : 'book',
        year: String(book.release_year || 'N/A'),
        description:
          book.description ||
          (authors.length > 0
            ? `Auteur(s) : ${authors.join(', ')}`
            : 'Aucune description disponible.'),
        totalEpisodes: book.pages || null,
        isAiring: false,
        genres: tags,
        isAdult: false,
        creator: mainAuthor,
      } satisfies MediaItem;
    });
  } catch (error) {
    window.clearTimeout(timeoutId);
    console.error('Erreur Hardcover API', error);
    return [];
  }
};