// Repository: Escalation. Raised by the other admins; the Super Admin resolves them.
import { escalationApi } from '../api';
import { createRepositorySlice } from '../../shared/repositorySlice';
import { createWriteThunk } from '../../shared/thunkHelpers';
import { addClearCases, modalClosed } from '../lifecycle';

const escalations = createRepositorySlice({
  name: 'superEscalations',
  select: (state) => state.superAdmin.escalations,
  lifecycle: { addClearCases, closeAction: modalClosed },
  sections: ['escalations'],
});

export const {
  create: createEscalation,
  read: readEscalations,
  update: updateEscalation,
  delete: deleteEscalation,
} = escalations.actions;

export const fetchEscalations = (manual) => escalations.fetchList({ call: escalationApi.list, manual });
export const resolveEscalation = createWriteThunk('superEscalations/resolve', escalationApi.resolve, (data, arg) => [
  updateEscalation({ id: arg.id, status: 'resolved', ...(data && typeof data === 'object' ? data : {}) }),
]);

export default escalations.reducer;
