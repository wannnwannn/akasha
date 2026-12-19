export type MediaSource =
  | 'tmdb'
  | 'anilist'
  | 'shikimori'
  | 'openlibrary'
  | 'hardcover'
  | 'manual'
  | 'youtube';

export type MediaType =
  | 'movie'
  | 'tv'
  | 'anime'
  | 'manga'
  | 'webtoon'
  | 'book'
  | 'youtube'
  | 'manual';

export type LibraryStatus = 'planning' | 'watching' | 'completed' | 'on_hold';

export type LibraryFilterTab =
  | 'favorites'
  | 'watching'
  | 'planning'
  | 'completed'
  | 'on_hold'
  | 'reminders';

export interface MediaItem {
  id: string;
  source: MediaSource;
  title: string;
  cover: string | null;
  type: MediaType;
  year: string | number;
  description: string;
  totalEpisodes?: number | null;
  total_episodes?: number | null;
  isAiring?: boolean;
  genres?: string[];
  runtime?: number;
  prod_status?: string;
  isAdult?: boolean;
  creator?: string;
}

export interface LibraryItem {
  id: string;
  user_id: string;
  media_id: string;
  source: string;
  title: string;
  cover_url: string | null;
  type: string;
  status: LibraryStatus;
  progress: number;
  total_episodes: number | null;
  rating: number | null;
  created_at: string;
  updated_at: string;
  description?: string;
  year?: string;
  genres?: string[];
  tags?: string[];
  runtime?: number;
  prod_status?: string;
  creator?: string;
  custom_link?: string | null;
  notes?: string | null;
  reminder_day?: string | null;
  reminder_time?: string | null;
  is_favorite?: boolean;
  isAiring?: boolean;
  isAdult?: boolean;
  totalEpisodes?: number | null;
  rewatch_count?: number;
}

export type DetailItem = MediaItem | LibraryItem;