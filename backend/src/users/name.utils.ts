export function buildDisplayName(
  firstName?: string,
  lastName?: string,
  fallbackName?: string,
): string {
  const fallbackParts = (fallbackName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const first = (firstName || fallbackParts[0] || "").trim();
  const last = (lastName || fallbackParts.slice(1).join(" ") || "").trim();

  if (!first && !last) return "";
  if (!last || last.toLowerCase() === first.toLowerCase()) return first;
  return `${first} ${last}`;
}
