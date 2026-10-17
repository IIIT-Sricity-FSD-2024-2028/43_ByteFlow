import React, { useState, useEffect, useMemo } from 'react';
import api from '../../../services/apiClient';
import { ISSUE_CATEGORIES } from '../../../features/issues/api';
import './Issues.css';

export default function Issues({ onBack, onNavigate }) {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [createIssueError, setCreateIssueError] = useState('');

  // Form states
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('water');
  const [newPriority, setNewPriority] = useState('medium');
  const [newLocation, setNewLocation] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const fetchIssues = async () => {
    setLoading(true);
    try {
      const data = await api.getIssues();
      setIssues(data || []);
    } catch (err) {
      console.error('Failed to load issues:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIssues();
  }, []);

  const stats = useMemo(() => {
    const open = issues.filter((i) => i.status === 'open').length;
    const inProgress = issues.filter((i) => i.status === 'in-progress').length;
    const resolved = issues.filter((i) => i.status === 'resolved').length;
    return { open, inProgress, resolved };
  }, [issues]);

  const filteredIssues = useMemo(() => {
    let list = [...issues];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (i) =>
          (i.title || '').toLowerCase().includes(q) ||
          (i.description || '').toLowerCase().includes(q) ||
          (i.location || '').toLowerCase().includes(q)
      );
    }

    if (statusFilter !== 'all') {
      list = list.filter((i) => (i.status || '').toLowerCase() === statusFilter);
    }

    if (categoryFilter !== 'all') {
      list = list.filter((i) => (i.category || '').toLowerCase() === categoryFilter);
    }

    if (dateFrom) {
      list = list.filter((i) => (i.date || i.createdAt || '') >= dateFrom);
    }
    if (dateTo) {
      list = list.filter((i) => (i.date || i.createdAt || '') <= dateTo);
    }

    return list;
  }, [issues, searchQuery, statusFilter, categoryFilter, dateFrom, dateTo]);

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    setCreateIssueError('');
    if (!newTitle.trim()) {
      setCreateIssueError('Enter an issue title.');
      return;
    }
    if (newDescription.trim().length < 20) {
      setCreateIssueError('Please describe the issue in at least 20 characters.');
      return;
    }

    // Only DTO fields (the API rejects unknown properties); priority enum is
    // capitalized server-side while the select uses lowercase display values.
    const payload = {
      title: newTitle.trim(),
      category: newCategory,
      priority: { low: 'Low', medium: 'Medium', high: 'High' }[newPriority] || newPriority,
      location: newLocation.trim(),
      description: newDescription.trim(),
    };

    try {
      await api.createIssue(payload);
      window.showToast('Issue added successfully!', 'success');
      setShowCreateModal(false);
      setNewTitle('');
      setNewCategory('water');
      setNewPriority('medium');
      setNewLocation('');
      setNewDescription('');
      await fetchIssues();
    } catch (err) {
      setCreateIssueError(err?.message || 'Failed to report issue.');
    }
  };

  const handleResolveIssue = async (issueId) => {
    try {
      await api.updateIssueStatus(issueId, 'resolved', `Marked resolved by ${(localStorage.getItem('userRole') || 'Farmer').toLowerCase()}`);
      alert('Issue status marked as resolved.');
      setIssues((prev) =>
        prev.map((i) => (i.id === issueId ? { ...i, status: 'resolved' } : i))
      );
    } catch {
      alert('Failed to resolve issue.');
    }
  };

  return (
    <div className="farmer-issues-page">
      <div className="dashboard-container">
        {/* Header */}
        <header className="main-header">
          <button
            type="button"
            className="back-button"
            onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : window.history.back())}
            aria-label="Back to Dashboard"
            title="Back to Dashboard"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="page-title">Issues & Escalations Management</h1>
          <button
            className="add-issue-btn"
            onClick={() => {
              setCreateIssueError('');
              setShowCreateModal(true);
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Report Issue
          </button>
        </header>

        {/* Stats Row */}
        <div className="stats-container">
          <div className="stat-card open-card">
            <div className="stat-icon">⚠️</div>
            <div className="stat-content">
              <span className="stat-label">Open Issues</span>
              <span className="stat-value">{stats.open}</span>
            </div>
          </div>
          <div className="stat-card in-progress-card">
            <div className="stat-icon">🔄</div>
            <div className="stat-content">
              <span className="stat-label">In Progress</span>
              <span className="stat-value">{stats.inProgress}</span>
            </div>
          </div>
          <div className="stat-card resolved-card">
            <div className="stat-icon">✅</div>
            <div className="stat-content">
              <span className="stat-label">Resolved Issues</span>
              <span className="stat-value">{stats.resolved}</span>
            </div>
          </div>
        </div>

        {/* Filters Section */}
        <div className="filters-section">
          <div className="search-box">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search issues..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-buttons">
            <button
              className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All
            </button>
            <button
              className={`filter-btn ${statusFilter === 'open' ? 'active' : ''}`}
              onClick={() => setStatusFilter('open')}
            >
              Open
            </button>
            <button
              className={`filter-btn ${statusFilter === 'in-progress' ? 'active' : ''}`}
              onClick={() => setStatusFilter('in-progress')}
            >
              In Progress
            </button>
            <button
              className={`filter-btn ${statusFilter === 'resolved' ? 'active' : ''}`}
              onClick={() => setStatusFilter('resolved')}
            >
              Resolved
            </button>
          </div>

          <div className="category-filter">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {ISSUE_CATEGORIES.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div className="date-filter">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <span>to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>

        {/* Issues List */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
            Loading issues...
          </div>
        ) : filteredIssues.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
            No issues found matching your filters.
          </div>
        ) : (
          <div className="issues-grid">
            {filteredIssues.map((issue) => (
              <div key={issue.id} className={`issue-card ${issue.status || 'open'}`}>
                <div>
                  <div className="issue-header">
                    <div>
                      <h3 className="issue-title">{issue.title}</h3>
                      <div className="issue-meta">
                        <span>🏷️ {issue.category}</span>
                        <span>📍 {issue.location || 'Field'}</span>
                        <span>📅 {issue.date || 'Today'}</span>
                      </div>
                    </div>
                    <span className={`status-badge ${issue.status}`}>
                      {issue.status}
                    </span>
                  </div>
                  <p className="issue-description" style={{ marginTop: '12px' }}>
                    {issue.description}
                  </p>
                </div>

                <div className="issue-actions">
                  <button
                    className="action-btn outline"
                    onClick={() => setSelectedIssue(issue)}
                  >
                    View Details
                  </button>
                  {issue.status !== 'resolved' && (
                    <button
                      className="action-btn filled"
                      onClick={() => handleResolveIssue(issue.id)}
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Report Issue Modal */}
      {showCreateModal && (
        <div className="modal-overlay active" onClick={() => setShowCreateModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Report New Issue</h3>
            <form onSubmit={handleCreateIssue}>
              {createIssueError && (
                <div className="form-error" role="alert">
                  {createIssueError}
                </div>
              )}
              <div className="form-group">
                <label>Issue Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Drip pipeline leak near valve 3"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                >
                  {ISSUE_CATEGORIES.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High (Urgent)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Location / Plot</label>
                <input
                  type="text"
                  placeholder="e.g. Field #3, South Border"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Detailed Description</label>
                <textarea
                  rows="3"
                  placeholder="Explain symptoms, severity, and needed resources..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  required
                  minLength={20}
                />
                <p className="form-hint">{newDescription.trim().length}/20 characters minimum</p>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="action-btn outline"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="action-btn filled">
                  Submit Issue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Issue Details Modal */}
      {selectedIssue && (
        <div className="modal-overlay active" onClick={() => setSelectedIssue(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">{selectedIssue.title}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '14px' }}>
              <div><strong>Status:</strong> <span className={`status-badge ${selectedIssue.status}`}>{selectedIssue.status}</span></div>
              <div><strong>Category:</strong> {selectedIssue.category}</div>
              <div><strong>Priority:</strong> {selectedIssue.priority || 'Medium'}</div>
              <div><strong>Location:</strong> {selectedIssue.location || 'General Farm'}</div>
              <div><strong>Reported By:</strong> {selectedIssue.reportedBy || 'Farmer'}</div>
              <div><strong>Description:</strong> {selectedIssue.description}</div>
              {selectedIssue.timeline && selectedIssue.timeline.length > 0 && (
                <div>
                  <strong>Resolution Timeline:</strong>
                  <ul style={{ margin: '8px 0 0 16px', padding: 0 }}>
                    {selectedIssue.timeline.map((item, idx) => (
                      <li key={idx} style={{ marginBottom: '4px' }}>
                        {item.action} ({item.date}) by {item.user}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="modal-actions" style={{ marginTop: '24px' }}>
              {selectedIssue.status !== 'resolved' && (
                <button
                  type="button"
                  className="action-btn filled"
                  onClick={() => {
                    handleResolveIssue(selectedIssue.id);
                    setSelectedIssue(null);
                  }}
                >
                  Mark as Resolved
                </button>
              )}
              <button
                type="button"
                className="action-btn outline"
                onClick={() => setSelectedIssue(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
