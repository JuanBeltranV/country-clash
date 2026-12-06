export const RECORD_KEY = "country-clash.best-score.v1";

export function readRecord(storage) {
  try {
    const value = storage.getItem(RECORD_KEY);
    if (value === null || !/^\d+$/.test(value)) return 0;
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 0 ? number : 0;
  } catch { return 0; }
}

export function saveRecord(storage, score) {
  if (!Number.isSafeInteger(score) || score < 0) return false;
  try {
    storage.setItem(RECORD_KEY, String(Math.max(readRecord(storage), score)));
    return true;
  } catch { return false; }
}
