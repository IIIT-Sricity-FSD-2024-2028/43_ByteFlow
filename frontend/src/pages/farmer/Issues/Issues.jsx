import React, { useState, useEffect, useMemo } from 'react';
import api from '../../../services/apiClient';
import { useToast } from '../../../components/feedback/ToastProvider';
import { uploadIssueAttachment } from '../../../services/endpoints';
import IssueAttachments from '../../../components/Issues/IssueAttachments';
import IssueActionModal from '../../../components/Issues/IssueActionModal';
import { ISSUE_CATEGORIES } from '../../../features/issues/api';
import './Issues.css';

export default function Issues({ onBack, onNavigate }) {
  const { showToast } = useToast();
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
  const [actionModal, setActionModal] = useState(null);
  const currentRole = (typeof window !== 'undefined' && localStorage.getItem('userRole')) || '';
  const canHandleEscalations = /Supervisor|Admin/i.test(currentRole);

  // Form states
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('water');
  const [newPriority, setNewPriority] = useState('medium');
  const [newLocation, setNewLocation] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPhoto, setNewPhoto] = useState(null);
  const [newPhotoError, setNewPhotoError] = useState('');
  const [newPhotoPreview, setNewPhotoPreview] = useState('');

  function handleNewPhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setNewPhotoError('Choose a PNG or JPEG image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNewPhotoError('Image must be 5 MB or smaller.');
      return;
    }
    setNewPhotoError('');
    setNewPhoto(file);
    setNewPhotoPreview(URL.createObjectURL(file));
  }

  function clearNewPhoto() {
    if (newPhotoPreview) URL.revokeObjectURL(newPhotoPreview);
    setNewPhoto(null);
    setNewPhotoPreview('');
    setNewPhotoError('');
  }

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
      const created = await api.createIssue(payload);
      if (newPhoto && created?.id) {
        try {
          await uploadIssueAttachment(created.id, newPhoto);
          window.showToast('Issue added with photo!', 'success');
        } catch (uploadError) {
          window.showToast(
            `Issue added, but the photo failed to upload: ${uploadError?.message || 'unknown error'}`,
            'error',
          );
        }
      } else {
        window.showToast('Issue added successfully!', 'success');
      }
      setShowCreateModal(false);
      setNewTitle('');
      setNewCategory('water');
      setNewPriority('medium');
      setNewLocation('');
      setNewDescription('');
      clearNewPhoto();
      await fetchIssues();
    } catch (err) {
      setCreateIssueError(err?.message || 'Failed to report issue.');
    }
  };

  const handleResolveIssue = async (issueId) => {
    try {
      await api.updateIssueStatus(issueId, 'resolved', `Marked resolved by ${(localStorage.getItem('userRole') || 'Farmer').toLowerCase()}`);
      showToast('Issue marked as resolved');
      setIssues((prev) =>
        prev.map((i) => (i.id === issueId ? { ...i, status: 'resolved' } : i))
      );
      setSelectedIssue((prev) => (prev && prev.id === issueId ? { ...prev, status: 'resolved' } : prev));
    } catch (err) {
      showToast(err?.message || 'Failed to resolve issue.', 'error');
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
                  <IssueAttachments issueId={issue.id} attachments={issue.attachments} />
                </div>

                <div className="issue-actions">
                  <button
                    className="action-btn outline"
                    onClick={() => setSelectedIssue(issue)}
                  >
                    View Details
                  </button>
                  {!['resolved', 'closed', 'escalated'].includes(issue.status) && (
                    <button
                      className="action-btn filled"
                      onClick={() => handleResolveIssue(issue.id)}
                    >
                      Mark Resolved
                    </button>
                  )}
                  {['resolved', 'closed'].includes(issue.status) && (
                    <button
                      className="action-btn outline"
                      onClick={() => setActionModal({ mode: 'reopen', issue })}
                    >
                      Not resolved — Reopen
                    </button>
                  )}
                  {Number(issue.reopenCount || 0) >= 2 && issue.status !== 'escalated' && (
                    <button
                      className="action-btn outline"
                      onClick={() => setActionModal({ mode: 'escalate', issue })}
                    >
                      Escalate complaint
                    </button>
                  )}
                  {issue.status === 'escalated' && canHandleEscalations && (
                    <>
                      <button
                        className="action-btn outline"
                        onClick={() => setActionModal({ mode: 'acknowledge', issue })}
                      >
                        Acknowledge
                      </button>
                      <button
                        className="action-btn filled"
                        onClick={() => setActionModal({ mode: 'resolve', issue })}
                      >
                        Resolve complaint
                      </button>
                    </>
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

              <div className="form-group">
                <label>Photo (optional)</label>
                <input
                  type="file"
                  id="farmer-issue-photo"
                  accept="image/png,image/jpeg"
                  capture="environment"
                  onChange={handleNewPhotoChange}
                />
                <p className="form-hint">PNG or JPEG, up to 5 MB.</p>
                {newPhotoError && (
                  <p className="form-hint" style={{ color: '#b91c1c' }} role="alert">
                    {newPhotoError}
                  </p>
                )}
                {newPhotoPreview && (
                  <div style={{ marginTop: '10px' }}>
                    <img
                      src={newPhotoPreview}
                      alt="Selected issue photo preview"
                      style={{ maxWidth: '200px', borderRadius: '10px', display: 'block' }}
                    />
                    <button type="button" className="action-btn outline" style={{ marginTop: '8px' }} onClick={clearNewPhoto}>
                      Remove photo
                    </button>
                  </div>
                )}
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
      {actionModal && (
        <IssueActionModal
          mode={actionModal.mode}
          issue={actionModal.issue}
          onClose={() => setActionModal(null)}
          onDone={() => fetchIssues()}
        />
      )}

    </div>
  );
}
