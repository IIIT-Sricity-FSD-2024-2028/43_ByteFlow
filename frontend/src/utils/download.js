import { fetchBlob } from '../services/apiClient';

/** Save a Blob to disk with the given filename. */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/** Fetch an authenticated binary endpoint and save it. */
export async function downloadFile(path, filename) {
  const blob = await fetchBlob(path);
  saveBlob(blob, filename);
  return blob;
}

/** 'YYYY-MM' → inclusive fromDate/toDate query params. */
export function monthRange(month) {
  if (!month) return {};
  const [year, monthIndex] = month.split('-').map(Number);
  if (!year || !monthIndex) return {};
  const lastDay = new Date(year, monthIndex, 0).getDate();
  return {
    fromDate: `${month}-01`,
    toDate: `${month}-${String(lastDay).padStart(2, '0')}`,
  };
}
