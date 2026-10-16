/**
 * Persistent store for completed Farmer Warnings & Alerts.
 *
 * The backend is not involved, so completed warning IDs are kept in
 * localStorage under a dedicated key. Only the warning's stable `id` is stored
 * (never the warning text), as a JSON array.
 */
const STORAGE_KEY = 'farmer_completed_warnings';

export function loadCompletedWarningIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(id => typeof id === 'number' || typeof id === 'string');
  } catch {
    return [];
  }
}

export function saveCompletedWarningIds(ids) {
  try {
    const unique = [...new Set(ids)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(unique));
    return unique;
  } catch {
    return ids;
  }
}

export function addCompletedWarningId(id) {
  const ids = loadCompletedWarningIds();
  if (!ids.includes(id)) {
    ids.push(id);
  }
  return saveCompletedWarningIds(ids);
}
