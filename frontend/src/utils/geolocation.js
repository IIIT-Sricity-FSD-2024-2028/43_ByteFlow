/**
 * Geolocation capture for attendance check-in (Feature 6).
 * Resolves with { location } on success or { error } with a stable code:
 *   permission_denied | unavailable | timeout | unsupported
 */
export function getCurrentPositionSafe(options = {}) {
  const { timeoutMs = 10000 } = options;
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({ error: 'unavailable' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ error: 'timeout' });
    }, timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const { latitude, longitude, accuracy } = position.coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          resolve({ error: 'unavailable' });
          return;
        }
        resolve({
          location: {
            latitude,
            longitude,
            accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : undefined,
          },
        });
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const code = error?.code;
        resolve({
          error:
            code === 1
              ? 'permission_denied'
              : code === 3
                ? 'timeout'
                : 'unavailable',
        });
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      },
    );
  });
}
