import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { useFarmerLinking, useFarmers, useWorkerRequests } from '../../features/people/hooks';
import RatingInline from '../../features/ratings/RatingInline';

export default function FindFarmer() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { farmers, loading, error, reload: reloadFarmers } = useFarmers();
  const { requests, reload: reloadRequests } = useWorkerRequests();
  const [query, setQuery] = useState('');

  const { requestFarmer, leaveFarmer, submitting } = useFarmerLinking(async (_result, action) => {
    showToast(action === 'leave' ? 'You left the farmer' : 'Request sent to farmer');
    await Promise.all([reloadFarmers(), reloadRequests()]);
  });

  const requestByFarmer = useMemo(() => {
    const map = new Map();
    requests
      .filter((request) => request.status === 'accepted' || request.status === 'pending')
      .forEach((request) => map.set(Number(request.farmerId), request.status));
    return map;
  }, [requests]);

  const visible = farmers.filter((farmer) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return [farmer.name, farmer.email, farmer.farmName, farmer.location]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(needle));
  });

  async function handleRequest(farmer) {
    try {
      await requestFarmer(farmer.id);
    } catch (err) {
      showToast(err?.message || 'Could not send the request', 'error');
    }
  }

  async function handleLeave(farmer) {
    if (!window.confirm(`Leave ${farmer.name}? Your tasks, attendance and wage history stays with you.`)) return;
    try {
      await leaveFarmer(farmer.id);
    } catch (err) {
      showToast(err?.message || 'Could not leave the farmer', 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <h1>Find a Farmer</h1>
      </div>

      <div className="card">
        <div className="form-group">
          <label htmlFor="search">Search farmers</label>
          <input
            id="search"
            className="input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, farm or location"
          />
        </div>

        <div className="card-block">
          <div className="section-header">
            <h2>Farmers</h2>
            <span className="section-badge">{visible.length}</span>
          </div>

          {error && <div className="error-banner">{error}</div>}
          {loading && <div className="loading-state">Loading farmers…</div>}
          {!loading && visible.length === 0 && <div className="empty-state">No farmers matched your search.</div>}

          {visible.map((farmer) => {
            const status = requestByFarmer.get(Number(farmer.id));
            return (
              <div key={farmer.id} className="list-row">
                <div>
                  <div className="list-row-title">
                    {farmer.name}
                    <RatingInline userId={farmer.id} />
                  </div>
                  <div className="list-row-meta">
                    {farmer.farmName || 'Farm'} · {farmer.location || farmer.email || '—'}
                  </div>
                </div>

                {status === 'accepted' ? (
                  <div className="list-row-actions">
                    <span className="badge badge-success">joined</span>
                    <button
                      type="button"
                      className="btn-secondary btn-small"
                      disabled={submitting}
                      onClick={() => handleLeave(farmer)}
                    >
                      Leave
                    </button>
                  </div>
                ) : status === 'pending' ? (
                  <span className="badge badge-warning">pending</span>
                ) : (
                  <button
                    type="button"
                    className="btn-primary btn-small"
                    disabled={submitting}
                    onClick={() => handleRequest(farmer)}
                  >
                    Send request
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
