import { WEEK_DAYS } from '../constants/weekDays';

export function getNextOccurrence(
  reminderJsonStr: string | undefined | null,
  timeStr: string | undefined | null
): Date | null {
  if (!reminderJsonStr || !timeStr) return null;

  try {
    const parsed = JSON.parse(reminderJsonStr) as {
      date?: string;
      days?: string[];
      frequency?: number;
    };
    const [hours, minutes] = timeStr.split(':').map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;

    const now = new Date();

    if (parsed.date) {
      const specificDate = new Date(`${parsed.date}T00:00:00`);
      if (Number.isNaN(specificDate.getTime())) return null;
      specificDate.setHours(hours, minutes, 0, 0);
      return specificDate;
    }

    if (Array.isArray(parsed.days) && parsed.days.length > 0) {
      const currentDayNum = now.getDay();
      let minDiff = 14;

      parsed.days.forEach((dayName: string) => {
        const targetDayConf = WEEK_DAYS.find((d) => d.value === dayName);
        if (targetDayConf) {
          let diff = targetDayConf.num - currentDayNum;
          if (
            diff < 0 ||
            (diff === 0 &&
              (now.getHours() > hours ||
                (now.getHours() === hours && now.getMinutes() >= minutes)))
          ) {
            diff += 7;
          }
          if (diff < minDiff) minDiff = diff;
        }
      });

      if (minDiff === 14) return null;
      const nextDate = new Date(now);
      nextDate.setDate(now.getDate() + minDiff);
      nextDate.setHours(hours, minutes, 0, 0);
      return nextDate;
    }
  } catch {
    return null;
  }

  return null;
}