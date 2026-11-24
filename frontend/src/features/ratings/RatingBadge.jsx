import { useCallback, useEffect, useState } from 'react';
import useSocketEvent from '../../hooks/useSocketEvent';
import { ratingsApi } from './api';

const REFRESH_MS = 60_000;

/**
 * The signed-in user's rating, shown as a compact badge. It loads once, follows
 * live `ratings:change` socket events, and polls as a fallback so the value
 * updates without a full page refresh.
 */
export default function RatingBadge({ title = 'Your current rating' }) {
  const [score, setScore] = useState(null);

  const load = useCallback(() => {
    ratingsApi
      .myRating()
      .then((profile) => {
        if (profile && profile.ratingScore !== undefined) {
          setScore(Number(profile.ratingScore));
        }
      })
      .catch(() => {
        /* badge is non-critical */
      });
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const onChange = useCallback((payload) => {
    if (payload && payload.ratingScore !== undefined) {
      setScore(Number(payload.ratingScore));
    }
  }, []);
  useSocketEvent('ratings:change', onChange);

  if (score === null || !Number.isFinite(score)) return null;

  return (
    <span
      title={title}
      aria-label={`Rating ${score}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 12px',
        borderRadius: 999,
        background: '#FEF3C7',
        color: '#92400E',
        fontWeight: 700,
        fontSize: 13,
        lineHeight: 1,
        whiteSpace: 'nowrap',
      }}
    >
      <span aria-hidden="true">⭐</span>
      {score.toLocaleString('en-IN')}
    </span>
  );
}
