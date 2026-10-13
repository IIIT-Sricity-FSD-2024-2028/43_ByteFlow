/**
 * SupervisorAnalytics — React port of frontend_V0/supervisor-analytics/.
 * Static KPIs/tables preserved exactly; export uses utils/formatters.
 */
import { exportReport } from '../../utils/formatters';
import styles from './SupervisorAnalytics.module.css';

function dialogInfo(message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog.info === 'function') {
    window.dialog.info(message, options);
  }
}

const REPORT_DATA = {
  title: 'Supervisor Analytics Report',
  generatedAt: new Date().toLocaleString(),
  kpis: {
    totalFarmers: 5,
    aggregateYield: '125 tons',
    activeCrops: 12,
    tasksCompleted: 156,
  },
  cropDistribution: {
    wheat: '40%',
    rice: '27%',
    corn: '20%',
    soybean: '13%',
  },
  regionalPerformance: {
    north: '80%',
    south: '65%',
    east: '90%',
    west: '55%',
  },
  farmers: [
    { name: 'Ram Singh', farm: 'Green Valley Farm', yield: 45.2, tasksDone: 52, score: '92%', status: 'Excellent' },
    { name: 'Vikram Sahay', farm: 'Sunrise Organics', yield: 38.7, tasksDone: 48, score: '85%', status: 'Good' },
    { name: 'Arjun Patel', farm: 'Harvest Fields', yield: 41.1, tasksDone: 56, score: '78%', status: 'Average' },
  ],
};

export default function SupervisorAnalytics({ onNavigate }) {
  const handleExport = () => {
    exportReport({ ...REPORT_DATA, generatedAt: new Date().toLocaleString() });
  };

  const handlePagination = (action) => {
    console.log(`Pagination: ${action}`);
  };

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
                  <span className={styles['kpi-value']}>5</span>
                </div>
              </div>
              <div className={styles['kpi-card']}>
                <div className={styles['kpi-icon']}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                  </svg>
                </div>
                <div className={styles['kpi-content']}>
                  <span className={styles['kpi-label']}>Aggregate Yield</span>
                  <span className={styles['kpi-value']}>125 tons</span>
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
                  <span className={styles['kpi-label']}>Active Crops</span>
                  <span className={styles['kpi-value']}>12</span>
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
                  <span className={styles['kpi-value']}>156</span>
                </div>
              </div>
            </div>
          </section>

          <section className={styles['middle-section']}>
            <div className={styles['alerts-card']}>
              <h3 className={styles['card-title']}>Critical Alerts</h3>
              <div className={styles['alerts-list']}>
                <div className={`${styles['alert-item']} ${styles.warning}`}>
                  <div className={styles['alert-icon']}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 6v6l4 2" />
                    </svg>
                  </div>
                  <div className={styles['alert-content']}>
                    <span className={styles['alert-title']}>Monthly report due</span>
                    <span className={styles['alert-desc']}>Submit by March 31</span>
                  </div>
                </div>
                <div className={`${styles['alert-item']} ${styles.urgent}`}>
                  <div className={styles['alert-icon']}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                  </div>
                  <div className={styles['alert-content']}>
                    <span className={styles['alert-title']}>Farm inspection overdue</span>
                    <span className={styles['alert-desc']}>Harvest Fields - 3 days pending</span>
                  </div>
                </div>
                <div className={`${styles['alert-item']} ${styles.info}`}>
                  <div className={styles['alert-icon']}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                  </div>
                  <div className={styles['alert-content']}>
                    <span className={styles['alert-title']}>Weather alert</span>
                    <span className={styles['alert-desc']}>Heavy rain expected this weekend</span>
                  </div>
                </div>
              </div>
              <button className={styles['view-all-btn']} onClick={() => dialogInfo('Viewing all critical actions...', { title: 'Info' })}>
                View All Actions
              </button>
            </div>

            <div className={styles['crop-distribution-card']}>
              <h3 className={styles['card-title']}>Crop Distribution</h3>
              <div className={styles['crop-chart']}>
                <div className={styles['chart-visual']}>
                  <div className={styles['donut-chart']}>
                    <svg viewBox="0 0 160 160" width="160" height="160">
                      <circle cx="80" cy="80" r="60" fill="none" stroke="#E2E8F0" strokeWidth="20" />
                      <circle cx="80" cy="80" r="60" fill="none" stroke="#7C3AED" strokeWidth="20" strokeDasharray="150 377" strokeDashoffset="0" transform="rotate(-90 80 80)" />
                      <circle cx="80" cy="80" r="60" fill="none" stroke="#10B981" strokeWidth="20" strokeDasharray="100 377" strokeDashoffset="-150" transform="rotate(-90 80 80)" />
                      <circle cx="80" cy="80" r="60" fill="none" stroke="#F59E0B" strokeWidth="20" strokeDasharray="75 377" strokeDashoffset="-250" transform="rotate(-90 80 80)" />
                      <circle cx="80" cy="80" r="60" fill="none" stroke="#3B82F6" strokeWidth="20" strokeDasharray="52 377" strokeDashoffset="-325" transform="rotate(-90 80 80)" />
                    </svg>
                  </div>
                </div>
                <div className={styles['crop-legend']}>
                  <div className={styles['legend-item']}>
                    <span className={styles['legend-dot']} style={{ background: '#7C3AED' }} />
                    <span className={styles['legend-label']}>Wheat</span>
                    <span className={styles['legend-value']}>40%</span>
                  </div>
                  <div className={styles['legend-item']}>
                    <span className={styles['legend-dot']} style={{ background: '#10B981' }} />
                    <span className={styles['legend-label']}>Rice</span>
                    <span className={styles['legend-value']}>27%</span>
                  </div>
                  <div className={styles['legend-item']}>
                    <span className={styles['legend-dot']} style={{ background: '#F59E0B' }} />
                    <span className={styles['legend-label']}>Corn</span>
                    <span className={styles['legend-value']}>20%</span>
                  </div>
                  <div className={styles['legend-item']}>
                    <span className={styles['legend-dot']} style={{ background: '#3B82F6' }} />
                    <span className={styles['legend-label']}>Soybean</span>
                    <span className={styles['legend-value']}>13%</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className={styles['regional-section']}>
            <div className={styles['regional-card']}>
              <h3 className={styles['card-title']}>Regional Performance</h3>
              <div className={styles['regional-content']}>
                <div className={styles['regional-chart']}>
                  <div className={styles['bar-chart']}>
                    <div className={styles['bar-group']}>
                      <div className={styles.bar} style={{ height: '80%', background: '#7C3AED' }} />
                      <span className={styles['bar-label']}>North</span>
                    </div>
                    <div className={styles['bar-group']}>
                      <div className={styles.bar} style={{ height: '65%', background: '#10B981' }} />
                      <span className={styles['bar-label']}>South</span>
                    </div>
                    <div className={styles['bar-group']}>
                      <div className={styles.bar} style={{ height: '90%', background: '#F59E0B' }} />
                      <span className={styles['bar-label']}>East</span>
                    </div>
                    <div className={styles['bar-group']}>
                      <div className={styles.bar} style={{ height: '55%', background: '#3B82F6' }} />
                      <span className={styles['bar-label']}>West</span>
                    </div>
                  </div>
                </div>
                <div className={styles['regional-stats']}>
                  <div className={styles['stat-row']}>
                    <span className={styles['stat-name']}>Top Region</span>
                    <span className={styles['stat-value']}>East (90%)</span>
                  </div>
                  <div className={styles['stat-row']}>
                    <span className={styles['stat-name']}>Avg Performance</span>
                    <span className={styles['stat-value']}>72.5%</span>
                  </div>
                  <div className={styles['stat-row']}>
                    <span className={styles['stat-name']}>Total Farms</span>
                    <span className={styles['stat-value']}>4</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className={styles['farmer-table-section']}>
            <div className={styles['table-card']}>
              <div className={styles['table-header']}>
                <h3 className={styles['table-title']}>Individual Farmer Performance</h3>
                <div className={styles['table-actions']}>
                  <button className={styles['filter-btn']} onClick={() => dialogInfo('Filter options would open here', { title: 'Info' })}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                    </svg>
                  </button>
                  <button className={styles['sort-btn']} onClick={() => dialogInfo('Sort options would open here', { title: 'Info' })}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 6h18M6 12h12M9 18h6" />
                    </svg>
                  </button>
                </div>
              </div>
              <div className={styles['table-container']}>
                <table className={styles['farmer-table']}>
                  <thead>
                    <tr>
                      <th>Farmer Name</th>
                      <th>Farm</th>
                      <th>Yield (tons)</th>
                      <th>Tasks Done</th>
                      <th>Score</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Ram Singh</td>
                      <td>Green Valley Farm</td>
                      <td>45.2</td>
                      <td>52</td>
                      <td>92%</td>
                      <td><span className={`${styles['status-badge']} ${styles.success}`}>Excellent</span></td>
                    </tr>
                    <tr>
                      <td>Vikram Sahay</td>
                      <td>Sunrise Organics</td>
                      <td>38.7</td>
                      <td>48</td>
                      <td>85%</td>
                      <td><span className={`${styles['status-badge']} ${styles.warning}`}>Good</span></td>
                    </tr>
                    <tr>
                      <td>Arjun Patel</td>
                      <td>Harvest Fields</td>
                      <td>41.1</td>
                      <td>56</td>
                      <td>78%</td>
                      <td><span className={`${styles['status-badge']} ${styles.info}`}>Average</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className={styles['table-footer']}>
                <span className={styles['table-info']}>Showing 3 of 128 farmers</span>
                <div className={styles.pagination}>
                  <button className={styles['page-btn']} onClick={() => handlePagination('Previous')}>Previous</button>
                  <button className={styles['page-btn']} onClick={() => handlePagination('Next')}>Next</button>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
