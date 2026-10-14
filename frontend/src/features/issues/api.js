import { api } from '../../services/apiClient';

export const fetchIssues = () => api.getIssues();
export const submitIssue = (payload) => api.createIssue(payload);

export const ISSUE_CATEGORIES = [
  { value: 'equipment', label: 'Equipment' },
  { value: 'infrastructure', label: 'Infrastructure' },
  { value: 'water', label: 'Water' },
  { value: 'resources', label: 'Resources' },
  { value: 'crop', label: 'Crop' },
  { value: 'other', label: 'Other' },
];

export const ISSUE_PRIORITIES = [
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
];
