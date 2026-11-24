import { useCallback, useEffect, useState } from 'react';
import { ratingsApi } from './api';
import useSocketEvent from '../../hooks/useSocketEvent';

/**
 * Short-lived score cache for user-selection lists.
 *
 * Ratings change server-side whenever an evaluation is submitted, so a cached
 * value must not live forever: entries expire after TTL_MS and every
 * `ratings:change` event invalidates the affected user (or the whole cache when
 * the payload has no id). In-flight requests are shared so a list of rows does
 * not stampede the API.
 */
const TTL_MS = 30_000;
const cache = new Map(); // id -> { value, at }
const pending = new Map(); // id -> Promise<number|null>

export function invalidateRatingScores(userId) {
  if (userId === undefined || userId === null) {
    cache.clear();
    return;
  }
  cache.delete(Number(userId));
}

function fetchScore(userId) {
  const id = Number(userId);
  if (!Number.isFinite(id) || id <= 0) return Promise.resolve(null);

  const cached = cache.get(id);
  if (cached && Date.now() - cached.at < TTL_MS) {
    return Promise.resolve(cached.value);
  }

  if (!pending.has(id)) {
    pending.set(
      id,
      ratingsApi
        .scores([id])
        .then((map) => {
          const value = Number(map?.[String(id)] ?? 1000);
          cache.set(id, { value, at: Date.now() });
          return value;
        })
        .catch(() => null)
        .finally(() => pending.delete(id)),
    );
  }
  return pending.get(id);
}

/** Compact rating beside another user's name in selection lists. */
export default function RatingInline({ userId, prefix = '⭐' }) {
  const [score, setScore] = useState(() => {
    const cached = cache.get(Number(userId));
    return cached ? cached.value : null;
  });

  useEffect(() => {
    let active = true;
    fetchScore(userId).then((value) => {
      if (active && value !== null) setScore(value);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const onRatingChange = useCallback(
    (payload) => {
      // A change for this user arrives with an id; anything else clears the lot.
      if (payload?.userId !== undefined) {
        invalidateRatingScores(payload.userId);
      } else {
        invalidateRatingScores();
      }
      fetchScore(userId).then((value) => {
        if (value !== null) setScore(value);
      });
    },
    [userId],
  );
  useSocketEvent('ratings:change', onRatingChange);

  if (score === null || !Number.isFinite(score)) return null;

  return (
    <span
      title="Current rating"
      style={{
        color: '#92400E',
        background: '#FEF3C7',
        borderRadius: 999,
        padding: '2px 8px',
        fontSize: 12,
        fontWeight: 700,
        marginLeft: 8,
        whiteSpace: 'nowrap',
      }}
    >
      {prefix} {score.toLocaleString('en-IN')}
    </span>
  );
}
