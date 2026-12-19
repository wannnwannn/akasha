export const getSavedFilter = (key: string, defaultValue: string): string => {
  try {
    return window.localStorage.getItem(key) || defaultValue;
  } catch {
    return defaultValue;
  }
};