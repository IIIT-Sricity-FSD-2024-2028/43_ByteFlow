/**
 * SupervisorAnalytics — fully dynamic, API-driven analytics page.
 * Fetches live data from the backend and renders KPIs, crop distribution,
 * regional/farm performance, critical alerts, and a paginated farmer table.
 */
import CropPlanningHistoryReport from '../../features/cropPlanning/CropPlanningHistoryReport';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { getSession } from '../../services/storage';
import { request } from '../../services/apiClient';
import { exportReport } from '../../utils/formatters';
import styles from './SupervisorAnalytics.module.css';

const PAGE_SIZE = 5;

const CHART_COLORS = ['#7C3AED', '#10B981', '#F59E0B', '#3B82F6', '#EF4444', '#EC4899', '#14B8A6', '#F97316'];

function getStatusBadgeClass(score) {
  if (score >= 80) return 'success';
  if (score >= 50) return 'warning';
  return 'info';
}

function getStatusLabel(score) {
  if (score >= 80) return 'Excellent';
  if (score >= 50) return 'Good';
  return 'Average';
}

export default function SupervisorAnalytics({ onNavigate }) {
  const [analytics, setAnalytics] = useState(null);
  const [farmersOverview, setFarmersOverview] = useState(null);
  const [supervisions, setSupervisions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [attempt, setAttempt] = useState(0);

  const session = getSession();
  const supervisorId = session.userId;

  // Fetch all data on mount
  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const [reportData, overviewData, supervisionsData] = await Promise.all([
          request('/analytics/report').catch(() => null),
          request(`/users/farmers/overview?supervisorId=${supervisorId || ''}`).catch(() => null),
          request('/supervisions/incoming').catch(() => null),
        ]);
        if (cancelled) return;
        setAnalytics(reportData);
        setFarmersOverview(overviewData);
        setSupervisions(supervisionsData);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load analytics data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchData();
    return () => { cancelled = true; };
  }, [supervisorId, attempt]);

  // --- Derived KPIs ---
  const kpis = useMemo(() => {
    if (!analytics && !farmersOverview) return null;
    const ak = analytics?.kpis || {};
    const fo = farmersOverview || {};
    return {
      totalFarmers: fo.totalFarmers ?? ak.cropCount ?? 0,
      activeCrops: fo.activeCrops ?? ak.growingCropCount ?? 0,
      tasksCompleted: ak.taskCompleted ?? 0,
      totalTasks: ak.taskTotal ?? 0,
      openIssues: ak.issueOpen ?? 0,
      resolvedIssues: ak.issueResolved ?? 0,
    };
  }, [analytics, farmersOverview]);

  // --- Crop Distribution ---
  const cropDistribution = useMemo(() => {
    if (!analytics?.crops || analytics.crops.length === 0) return [];
    const counts = {};
    analytics.crops.forEach((c) => {
      const name = c.cropName || c.name || c.type || 'Unknown';
      counts[name] = (counts[name] || 0) + 1;
    });
    const total = analytics.crops.length;
    return Object.entries(counts)
      .map(([name, count], idx) => ({
        name,
        count,
        percent: Math.round((count / total) * 100),
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
      .sort((a, b) => b.count - a.count);
  }, [analytics]);

  // --- Donut chart segments ---
  const donutSegments = useMemo(() => {
    if (cropDistribution.length === 0) return [];
    const circumference = 2 * Math.PI * 60; // r=60
    let offset = 0;
    return cropDistribution.map((crop) => {
      const dash = (crop.percent / 100) * circumference;
      const segment = { ...crop, dash, offset: -offset, circumference };
      offset += dash;
      return segment;
    });
  }, [cropDistribution]);

  // --- Farm/Regional Performance (per-farmer breakdown) ---
  const farmerPerformance = useMemo(() => {
    const farmers = farmersOverview?.farmers || [];
    if (farmers.length === 0 && !analytics) return [];
    return farmers.map((f) => {
      const tasks = f.tasksCount || 0;
      const crops = f.cropsCount || 0;
      const hasInspection = f.lastInspection ? 1 : 0;
      // Simple performance score: weighted mix of tasks, crops, inspections
      const score = Math.min(100, Math.round((tasks * 5 + crops * 10 + hasInspection * 20)));
      return {
        ...f,
        score,
        status: f.status || 'unknown',
      };
    });
  }, [farmersOverview, analytics]);

  // --- Top performers for the bar chart ---
  const barData = useMemo(() => {
    return farmerPerformance
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((f, idx) => ({
        label: f.name || f.ownerName || `Farmer ${f.id}`,
        value: f.score,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }));
  }, [farmerPerformance]);

  const barStats = useMemo(() => {
    if (barData.length === 0) return { topName: 'N/A', topScore: 0, avgScore: 0 };
    const top = barData[0];
    const avg = Math.round(barData.reduce((s, b) => s + b.value, 0) / barData.length);
    return { topName: `${top.label} (${top.value}%)`, topScore: top.value, avgScore: avg };
  }, [barData]);

  // --- Critical Alerts from real data ---
  const alerts = useMemo(() => {
    const items = [];
    const fo = farmersOverview || {};
    const ak = analytics?.kpis || {};

    if (fo.pendingInspections > 0) {
      items.push({
        type: 'urgent',
        title: `${fo.pendingInspections} inspection(s) pending`,
        desc: 'Farm inspections require attention',
        icon: 'warning',
      });
    }
    if (ak.issueOpen > 0) {
      items.push({
        type: 'warning',
        title: `${ak.issueOpen} open issue(s)`,
        desc: 'Unresolved issues reported by farmers',
        icon: 'clock',
      });
    }
    if (ak.lowStockResources > 0) {
      items.push({
        type: 'urgent',
        title: `${ak.lowStockResources} resource(s) low stock`,
        desc: 'Resources need restocking',
        icon: 'warning',
      });
    }
    if (fo.scheduledInspections > 0) {
      items.push({
        type: 'info',
        title: `${fo.scheduledInspections} upcoming inspection(s)`,
        desc: 'Scheduled inspections this period',
        icon: 'info',
      });
    }
    if (fo.completedThisMonth > 0) {
      items.push({
        type: 'info',
        title: `${fo.completedThisMonth} inspection(s) completed this month`,
        desc: 'Good progress on inspections',
        icon: 'info',
      });
    }
    // Fallback: no alerts
    if (items.length === 0) {
      items.push({
        type: 'info',
        title: 'No critical alerts',
        desc: 'Everything is running smoothly',
        icon: 'info',
      });
    }
    return items;
  }, [analytics, farmersOverview]);

  // --- Farmer table with sorting & pagination ---
  const sortedFarmers = useMemo(() => {
    const list = [...farmerPerformance];
    if (sortField) {
      list.sort((a, b) => {
        const av = a[sortField];
        const bv = b[sortField];
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        return sortDir === 'asc'
          ? String(av || '').localeCompare(String(bv || ''))
          : String(bv || '').localeCompare(String(av || ''));
      });
    }
    return list;
  }, [farmerPerformance, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedFarmers.length / PAGE_SIZE));
  const paginatedFarmers = sortedFarmers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const handleSort = useCallback((field) => {
    setSortField((prev) => {
      if (prev === field) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        return field;
      }
      setSortDir('asc');
      return field;
    });
  }, []);

  const handleExport = useCallback(() => {
    const reportData = {
      title: 'Supervisor Analytics Report',
      generatedAt: new Date().toLocaleString(),
      kpis: kpis || {},
      farmers: farmerPerformance.map((f) => ({
        name: f.name || f.ownerName || '',
        farm: f.field || 'N/A',
        yield: f.cropsCount || 0,
        tasksDone: f.tasksCount || 0,
        score: `${f.score}%`,
        status: getStatusLabel(f.score),
      })),
    };
    exportReport(reportData);
  }, [kpis, farmerPerformance]);

  // --- RENDER ---

  if (loading) {
    return (
      <div className={styles['analytics-page']}>
        <div className={styles['main-container']}>
          <div className={styles['loading-state']}>
            <div className={styles['spinner']} />
            <p>Loading analytics data…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles['analytics-page']}>
        <div className={styles['main-container']}>
          <div className={styles['error-state']}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <p>{error}</p>
            <button className={styles['export-btn']} onClick={() => setAttempt((n) => n + 1)}>
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles['analytics-page']}>
      <div className={styles['main-container']}>
        <header className={styles['header-section']}>
          <div className={styles['header-left']}>
            <button className={styles['back-btn']} onClick={() => onNavigate('supervisor-dashboard')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className={styles['page-title']}>Supervisor Analytics & Reports</h1>
          </div>
          <div className={styles['header-right']}>
            <button className={styles['export-btn']} onClick={handleExport}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export Report
            </button>
          </div>
        </header>

        <main className={styles['main-content']}>
          {/* KPI Cards */}
          <section className={styles['kpi-section']}>
            <h2 className={styles['section-title']}>High-Level KPIs</h2>
            <div className={styles['kpi-grid']}>
              <div className={styles['kpi-card']}>
                <div className={styles['kpi-icon']}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <div className={styles['kpi-content']}>
                  <span className={styles['kpi-label']}>Total Farmers</span>
                  <span className={styles['kpi-value']}>{kpis?.totalFarmers ?? 0}</span>
                </div>
              </div>
              <div className={styles['kpi-card']}>
                <div className={styles['kpi-icon']}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                  </svg>
                </div>
                <div className={styles['kpi-content']}>
                  <span className={styles['kpi-label']}>Active Crops</span>
                  <span className={styles['kpi-value']}>{kpis?.activeCrops ?? 0}</span>
                </div>
              </div>
              <div className={styles['kpi-card']}>
                <div className={styles['kpi-icon']}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
                <div className={styles['kpi-content']}>
                  <span className={styles['kpi-label']}>Tasks Completed</span>
                  <span className={styles['kpi-value']}>
                    {kpis?.tasksCompleted ?? 0}
                    {kpis?.totalTasks ? <small style={{ fontSize: '0.6em', opacity: 0.6 }}> / {kpis.totalTasks}</small> : null}
                  </span>
                </div>
              </div>
              <div className={styles['kpi-card']}>
                <div className={styles['kpi-icon']}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <line x1="3" y1="9" x2="21" y2="9" />
                    <line x1="9" y1="21" x2="9" y2="9" />
                  </svg>
                </div>
                <div className={styles['kpi-content']}>
                  <span className={styles['kpi-label']}>Open Issues</span>
                  <span className={styles['kpi-value']}>{kpis?.openIssues ?? 0}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Middle Section: Alerts + Crop Distribution */}
          <section className={styles['middle-section']}>
            <div className={styles['alerts-card']}>
              <h3 className={styles['card-title']}>Critical Alerts</h3>
              <div className={styles['alerts-list']}>
                {alerts.map((alert, idx) => (
                  <div key={idx} className={`${styles['alert-item']} ${styles[alert.type]}`}>
                    <div className={styles['alert-icon']}>
                      {alert.icon === 'warning' ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                          <line x1="12" y1="9" x2="12" y2="13" />
                          <line x1="12" y1="17" x2="12.01" y2="17" />
                        </svg>
                      ) : alert.icon === 'clock' ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" />
                          <path d="M12 6v6l4 2" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      )}
                    </div>
                    <div className={styles['alert-content']}>
                      <span className={styles['alert-title']}>{alert.title}</span>
                      <span className={styles['alert-desc']}>{alert.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles['crop-distribution-card']}>
              <h3 className={styles['card-title']}>Crop Distribution</h3>
              {cropDistribution.length === 0 ? (
                <div className={styles['empty-state']}>No crop data available</div>
              ) : (
                <div className={styles['crop-chart']}>
                  <div className={styles['chart-visual']}>
                    <div className={styles['donut-chart']}>
                      <svg viewBox="0 0 160 160" width="160" height="160">
                        <circle cx="80" cy="80" r="60" fill="none" stroke="#E2E8F0" strokeWidth="20" />
                        {donutSegments.map((seg, idx) => (
                          <circle
                            key={idx}
                            cx="80"
                            cy="80"
                            r="60"
                            fill="none"
                            stroke={seg.color}
                            strokeWidth="20"
                            strokeDasharray={`${seg.dash} ${seg.circumference}`}
                            strokeDashoffset={seg.offset}
                            transform="rotate(-90 80 80)"
                          />
                        ))}
                      </svg>
                    </div>
                  </div>
                  <div className={styles['crop-legend']}>
                    {cropDistribution.map((crop, idx) => (
                      <div key={idx} className={styles['legend-item']}>
                        <span className={styles['legend-dot']} style={{ background: crop.color }} />
                        <span className={styles['legend-label']}>{crop.name}</span>
                        <span className={styles['legend-value']}>{crop.percent}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Farm Performance (was Regional) */}
          <section className={styles['regional-section']}>
            <div className={styles['regional-card']}>
              <h3 className={styles['card-title']}>Farm Performance</h3>
              {barData.length === 0 ? (
                <div className={styles['empty-state']}>No farmer performance data available</div>
              ) : (
                <div className={styles['regional-content']}>
                  <div className={styles['regional-chart']}>
                    <div className={styles['bar-chart']}>
                      {barData.map((bar, idx) => (
                        <div key={idx} className={styles['bar-group']}>
                          <div
                            className={styles.bar}
                            style={{ height: `${bar.value}%`, background: bar.color }}
                            title={`${bar.label}: ${bar.value}%`}
                          />
                          <span className={styles['bar-label']}>{bar.label.split(' ')[0]}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className={styles['regional-stats']}>
                    <div className={styles['stat-row']}>
                      <span className={styles['stat-name']}>Top Performer</span>
                      <span className={styles['stat-value']}>{barStats.topName}</span>
                    </div>
                    <div className={styles['stat-row']}>
                      <span className={styles['stat-name']}>Avg Performance</span>
                      <span className={styles['stat-value']}>{barStats.avgScore}%</span>
                    </div>
                    <div className={styles['stat-row']}>
                      <span className={styles['stat-name']}>Total Farms</span>
                      <span className={styles['stat-value']}>{kpis?.totalFarmers ?? 0}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Farmer Table */}
          <section className={styles['farmer-table-section']}>
            <div className={styles['table-card']}>
              <div className={styles['table-header']}>
                <h3 className={styles['table-title']}>Individual Farmer Performance</h3>
                <div className={styles['table-actions']}>
                  <button className={styles['sort-btn']} onClick={() => handleSort('score')} title="Sort by score">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 6h18M6 12h12M9 18h6" />
                    </svg>
                  </button>
                </div>
              </div>
              <div className={styles['table-container']}>
                {sortedFarmers.length === 0 ? (
                  <div className={styles['empty-state']} style={{ padding: '2rem' }}>
                    No farmer data available
                  </div>
                ) : (
                  <table className={styles['farmer-table']}>
                    <thead>
                      <tr>
                        <th onClick={() => handleSort('name')} style={{ cursor: 'pointer' }}>
                          Farmer Name {sortField === 'name' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </th>
                        <th>Farm / Field</th>
                        <th onClick={() => handleSort('cropsCount')} style={{ cursor: 'pointer' }}>
                          Crops {sortField === 'cropsCount' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </th>
                        <th onClick={() => handleSort('tasksCount')} style={{ cursor: 'pointer' }}>
                          Tasks {sortField === 'tasksCount' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </th>
                        <th onClick={() => handleSort('score')} style={{ cursor: 'pointer' }}>
                          Score {sortField === 'score' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedFarmers.map((f) => (
                        <tr key={f.id}>
                          <td>{f.name || f.ownerName || `Farmer #${f.id}`}</td>
                          <td>{f.field || 'N/A'}</td>
                          <td>{f.cropsCount ?? 0}</td>
                          <td>{f.tasksCount ?? 0}</td>
                          <td>{f.score}%</td>
                          <td>
                            <span className={`${styles['status-badge']} ${styles[getStatusBadgeClass(f.score)]}`}>
                              {getStatusLabel(f.score)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {sortedFarmers.length > 0 && (
                <div className={styles['table-footer']}>
                  <span className={styles['table-info']}>
                    Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, sortedFarmers.length)} of {sortedFarmers.length} farmers
                  </span>
                  <div className={styles.pagination}>
                    <button
                      className={styles['page-btn']}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage <= 1}
                    >
                      Previous
                    </button>
                    <span className={styles['page-indicator']}>
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      className={styles['page-btn']}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage >= totalPages}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          <CropPlanningHistoryReport supervisorId={supervisorId} />
        </main>
      </div>
    </div>
  );
}
