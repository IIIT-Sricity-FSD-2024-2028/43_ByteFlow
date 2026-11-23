// Repository: SystemError (the server records them; the admin works on them)
import { errorApi } from '../api';
import { createWriteThunk } from '../../shared/thunkHelpers';
import { createRepositorySlice } from './repositorySlice';

const errors = createRepositorySlice({
  name: 'systemErrors',
  key: 'systemErrors',
  getOne: errorApi.get,
  sections: ['overview', 'errors'],
});

export const {
  create: createSystemError,
  read: readSystemErrors,
  update: updateSystemError,
  delete: deleteSystemError,
} = errors.actions;

export const fetchSystemErrors = (filters, manual) => errors.fetchList({ call: errorApi.list, filters, manual });
export const fetchSystemError = errors.fetchOne;

const updated = (data) => [updateSystemError(data)];
export const setSystemErrorStatus = createWriteThunk('systemErrors/setStatus', errorApi.setStatus, updated);
export const assignSystemError = createWriteThunk('systemErrors/assign', errorApi.assign, updated);
export const resolveSystemError = createWriteThunk('systemErrors/resolve', errorApi.resolve, updated);
export const addSystemErrorNote = createWriteThunk('systemErrors/addNote', errorApi.addNote, updated);

export default errors.reducer;
