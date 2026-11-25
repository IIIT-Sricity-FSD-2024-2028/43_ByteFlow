/**
 * NearbySupervisors — supervisors within 15 km of the farmer's SAVED farm.
 *
 * Distances and ordering come from the backend, which measures from the
 * persisted farm location. This page never re-derives a distance from browser
 * state, and it re-fetches whenever the farm location changes.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { goTo } from '../../services/navigation';
import {
  NEARBY_RADIUS_KM,
  checkSupervisorEligible,
  getFarmLocation,
  getNearbySupervisors,
} from '../../features/farmLocation/api';
import styles from './NearbySupervisors.module.css';

export default function NearbySupervisors() {
  const [farm, setFarm] = useState(null);
  const [state, setState] = useState('loading'); // loading|ready|error|no-location
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState('');
  const [selectingId, setSelectingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('distance');

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      // The farm location is read first so the page can show exactly what the
      // search is centred on.
      const saved = await getFarmLocation();
      setFarm(saved);
      if (!saved || !saved.confirmed) {
        setState('no-location');
        setPayload(null);
        return;
      }
      // Ask for the server's maximum page: the default (50) silently hid
      // eligible supervisors ranked 51+ in a dense area, and this page has no
      // "load more" control. The radius is chosen by the server from its central
      // configuration; the page mirrors whatever it reports.
      const result = await getNearbySupervisors({ limit: 100 });
      setPayload(result);
      setState('ready');
    } catch (err) {
      setError(err.message || 'Could not load nearby supervisors.');
      setState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSelect(supervisor) {
    setActionError('');
    setSelectingId(supervisor.id);
    try {
      // Re-validate server-side before moving on: the displayed distance is
      // never trusted as proof of eligibility.
      await checkSupervisorEligible(supervisor.id);
      goTo(`/farmer/subscribe?supervisorId=${supervisor.id}`);
    } catch (err) {
      setActionError(err.message || 'This supervisor can no longer be selected.');
      // Refresh: eligibility may have changed (capacity, suspension, location).
      load();
    } finally {
      setSelectingId(null);
    }
  }

  const supervisors = useMemo(() => {
    const rows = payload?.supervisors || [];
    const query = search.trim().toLowerCase();
    const filtered = query
      ? rows.filter((s) =>
          [s.name, s.qualification, s.fieldOfStudy, s.institution, s.expertise]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(query),
        )
      : rows;
    if (sort === 'experience') {
      return [...filtered].sort(
        (a, b) => (b.experienceYears ?? -1) - (a.experienceYears ?? -1),
      );
    }
    // 'distance' is the server order; keep it.
    return filtered;
  }, [payload, search, sort]);

  if (state === 'loading') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.skeletonRow} />
          <div className={styles.skeletonRow} />
          <div className={styles.skeletonRow} />
          <p className={styles.muted}>Finding supervisors near your farm…</p>
        </div>
      </div>
    );
  }

  if (state === 'no-location') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <h2>Set your farm location first</h2>
            <p>
              Supervisors are matched to the exact position of your farm. Without a
              confirmed location there is nothing to measure distance from.
            </p>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => goTo('/farmer/complete-profile')}
            >
              Add farm location
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <h2>Could not load supervisors</h2>
            <p>{error}</p>
            <button type="button" className={styles.primaryBtn} onClick={load}>
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const total = payload?.total ?? 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Supervisors near your farm</h1>
          <p className={styles.subtitle}>
            Showing eligible supervisors within{' '}
            <strong>{payload?.radiusKm ?? NEARBY_RADIUS_KM} km</strong> of
            {farm?.villageTown || farm?.district
              ? ` ${[farm.villageTown, farm.district, farm.state].filter(Boolean).join(', ')}`
              : ' your farm'}
            .
          </p>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.secondaryBtn} onClick={load}>
            Refresh
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => goTo('/farmer/complete-profile')}
          >
            Change farm location
          </button>
        </div>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.farmChip}>
          <span className={styles.farmChipLabel}>Farm</span>
          <span className={styles.farmChipValue}>
            {farm?.latitude?.toFixed?.(5) ?? farm?.latitude},{' '}
            {farm?.longitude?.toFixed?.(5) ?? farm?.longitude}
          </span>
          {farm?.source ? <span className={styles.farmChipSource}>{farm.source}</span> : null}
        </div>
        <span className={styles.count}>
          {total} supervisor{total === 1 ? '' : 's'} found
        </span>
      </div>

      {total > 0 ? (
        <div className={styles.filters}>
          <input
            type="search"
            className={styles.search}
            placeholder="Search by name, qualification or specialisation…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search supervisors"
          />
          <select
            className={styles.sort}
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sort supervisors"
          >
            <option value="distance">Nearest first</option>
            <option value="experience">Most experience</option>
          </select>
        </div>
      ) : null}

      {actionError ? (
        <p className={styles.error} role="alert">
          {actionError}
        </p>
      ) : null}

      {total === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <h2>No supervisors within {payload?.radiusKm ?? NEARBY_RADIUS_KM} km</h2>
            <p>
              {payload?.message ||
                'No eligible supervisor has a verified workplace inside this radius yet.'}
            </p>
            <p className={styles.muted}>
              The search radius is {payload?.radiusKm ?? NEARBY_RADIUS_KM} km and is
              not expanded automatically. If your farm position is wrong, correct it
              and try again. Supervisors' exact coordinates are never shared.
            </p>
            <div className={styles.emptyActions}>
              <button type="button" className={styles.primaryBtn} onClick={load}>
                Try again
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => goTo('/farmer/complete-profile')}
              >
                Change farm location
              </button>
            </div>
          </div>
        </div>
      ) : (
        <ul className={styles.list}>
          {supervisors.map((supervisor) => (
            <li key={supervisor.id} className={styles.item}>
              <div className={styles.itemMain}>
                <div className={styles.itemHead}>
                  <h3 className={styles.name}>{supervisor.name || `Supervisor #${supervisor.id}`}</h3>
                  <span className={styles.distance}>{supervisor.distanceKm} km away</span>
                </div>

                <div className={styles.meta}>
                  {supervisor.qualification ? (
                    <span className={styles.metaItem}>
                      🎓 {supervisor.qualification}
                      {supervisor.fieldOfStudy ? ` — ${supervisor.fieldOfStudy}` : ''}
                    </span>
                  ) : null}
                  {supervisor.institution ? (
                    <span className={styles.metaItem}>🏛️ {supervisor.institution}</span>
                  ) : null}
                  {supervisor.experience ? (
                    <span className={styles.metaItem}>💼 {supervisor.experience} experience</span>
                  ) : null}
                  {[
                    supervisor.workplaceLocality,
                    supervisor.workplaceCity,
                    supervisor.workplaceDistrict,
                    supervisor.workplaceState,
                  ].filter(Boolean).length ? (
                    <span className={styles.metaItem}>
                      📍{' '}
                      {[
                        supervisor.workplaceLocality,
                        supervisor.workplaceCity,
                        supervisor.workplaceDistrict,
                        supervisor.workplaceState,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  ) : null}
                </div>

                {supervisor.certifications?.length ? (
                  <div className={styles.certRow}>
                    {supervisor.certifications.slice(0, 4).map((cert, index) => (
                      <span key={index} className={styles.certChip}>
                        {cert.name || cert.type || 'Certificate'}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className={styles.itemSide}>
                <div className={styles.planInfo}>
                  <span className={styles.planCount}>
                    {supervisor.availablePlanCount} of {supervisor.planCount} plans open
                  </span>
                  {supervisor.minPrice !== null && supervisor.minPrice !== undefined ? (
                    <span className={styles.price}>from ₹{supervisor.minPrice}</span>
                  ) : null}
                  {supervisor.isFullyBooked ? (
                    <span className={styles.full}>Fully booked</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled={selectingId === supervisor.id || supervisor.isFullyBooked}
                  onClick={() => handleSelect(supervisor)}
                >
                  {selectingId === supervisor.id ? 'Checking…' : 'View plans & select'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {total > 0 && supervisors.length === 0 ? (
        <p className={styles.muted}>No supervisor matches that search.</p>
      ) : null}
    </div>
  );
}
