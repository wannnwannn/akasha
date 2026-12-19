import type { SelectOption } from '../types/select';

export const FORMAT_OPTIONS: SelectOption[] = [
  { value: 'all', labelKey: 'type_all' },
  { value: 'movie', labelKey: 'type_movie' },
  { value: 'tv', labelKey: 'type_tv' },
  { value: 'anime', labelKey: 'type_anime' },
  { value: 'manga', labelKey: 'type_manga' },
  { value: 'webtoon', labelKey: 'type_webtoon' },
  { value: 'book', labelKey: 'type_book' },
  { value: 'youtube', label: 'YouTube' },
];

export const STATUS_OPTIONS: SelectOption[] = [
  { value: '', labelKey: 'status_add_to_list', disabled: true },
  { value: 'watching', labelKey: 'status_watching' },
  { value: 'planning', labelKey: 'status_planning' },
  { value: 'completed', labelKey: 'status_completed' },
  { value: 'on_hold', labelKey: 'status_on_hold' },
];

export const FREQUENCY_OPTIONS: SelectOption[] = [
  { value: '1', labelKey: 'toutes-les-semaines' },
  { value: '2', labelKey: '1-semaine-sur-2' },
  { value: '3', labelKey: '1-semaine-sur-3' },
  { value: '4', labelKey: '1-semaine-sur-4' },
];