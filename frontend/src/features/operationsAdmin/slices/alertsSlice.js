// Repository: OperationalAlert (the server raises them; the admin changes their status)
import { alertApi } from '../api';
import { createWriteThunk } from '../../shared/thunkHelpers';
import { createRepositorySlice } from './repositorySlice';

const alerts = createRepositorySlice({
  name: 'alerts',
  key: 'alerts',
  getOne: alertApi.get,
  sections: ['overview', 'alerts'],
});

export const {
  create: createAlert,
  read: readAlerts,
  update: updateAlert,
  delete: deleteAlert,
} = alerts.actions;

export const fetchAlerts = (filters, manual) => alerts.fetchList({ call: alertApi.list, filters, manual });
export const fetchAlert = alerts.fetchOne;
export const setAlertStatus = createWriteThunk('alerts/setStatus', alertApi.setStatus, (data) => [updateAlert(data)]);

export default alerts.reducer;
