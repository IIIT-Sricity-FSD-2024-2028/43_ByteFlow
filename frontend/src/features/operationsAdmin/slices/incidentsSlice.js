// Repository: OperationalIncident (the only one this admin can create)
import { incidentApi } from '../api';
import { createWriteThunk } from '../../shared/thunkHelpers';
import { createRepositorySlice } from './repositorySlice';

const incidents = createRepositorySlice({
  name: 'incidents',
  key: 'incidents',
  getOne: incidentApi.get,
  sections: ['overview', 'incidents'],
});

export const {
  create: createIncident,
  read: readIncidents,
  update: updateIncident,
  delete: deleteIncident,
} = incidents.actions;

export const fetchIncidents = (filters, manual) => incidents.fetchList({ call: incidentApi.list, filters, manual });
export const fetchIncident = incidents.fetchOne;

const updated = (data) => [updateIncident(data)];
export const submitNewIncident = createWriteThunk('incidents/create', incidentApi.create, (data) => [createIncident(data)]);
export const setIncidentStatus = createWriteThunk('incidents/setStatus', incidentApi.setStatus, updated);
export const assignIncident = createWriteThunk('incidents/assign', incidentApi.assign, updated);
export const resolveIncident = createWriteThunk('incidents/resolve', incidentApi.resolve, updated);
export const addIncidentNote = createWriteThunk('incidents/addNote', incidentApi.addNote, updated);

export default incidents.reducer;
