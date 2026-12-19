export interface WeekDayItem {
  labelKey: string;
  value: string;
  num: number;
}

export const WEEK_DAYS: WeekDayItem[] = [
  { labelKey: 'weekday_l', value: 'Lundi', num: 1 },
  { labelKey: 'weekday_m', value: 'Mardi', num: 2 },
  { labelKey: 'weekday_m', value: 'Mercredi', num: 3 },
  { labelKey: 'weekday_j', value: 'Jeudi', num: 4 },
  { labelKey: 'weekday_v', value: 'Vendredi', num: 5 },
  { labelKey: 'weekday_s', value: 'Samedi', num: 6 },
  { labelKey: 'weekday_d', value: 'Dimanche', num: 0 },
];