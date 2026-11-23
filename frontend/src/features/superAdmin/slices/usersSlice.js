// Repository: User. Admin accounts and platform users are both rows of the users table;
// each page loads the list it needs and the slice clears when the page closes.
import { userApi } from '../api';
import { createRepositorySlice } from '../../shared/repositorySlice';
import { createWriteThunk } from '../../shared/thunkHelpers';
import { addClearCases, modalClosed } from '../lifecycle';

const users = createRepositorySlice({
  name: 'superUsers',
  select: (state) => state.superAdmin.users,
  lifecycle: { addClearCases, closeAction: modalClosed },
  sections: ['dashboard', 'accounts', 'users', 'escalations'],
});

export const { create: createUser, read: readUsers, update: updateUser, delete: deleteUser, open: openUser } = users.actions;

export const fetchAllUsers = (manual) => users.fetchList({ call: userApi.all, manual });
export const fetchUserDirectory = (manual) => users.fetchList({ call: userApi.search, manual });
export const fetchAdminAccounts = (manual) => users.fetchList({ call: userApi.admins, manual });

// Writes: the reducer runs on success, then the page re-reads its list.
// The password is a non-enumerable argument (see features/auth/secrets.js).
export const submitNewUser = createWriteThunk('superUsers/createUser', (arg) => userApi.createUser({ ...arg, password: arg.password }), (data) => [createUser(data)]);
export const saveUser = createWriteThunk('superUsers/updateUser', (arg) => userApi.updateUser({ ...arg, ...(arg.password ? { password: arg.password } : {}) }), (data, arg) => [updateUser({ ...arg, ...(data || {}) })]);
export const removeUser = createWriteThunk('superUsers/deleteUser', userApi.deleteUser, (_, id) => [deleteUser(id)]);

export const submitNewAdmin = createWriteThunk('superUsers/createAdmin', (arg) => userApi.createAdmin({ ...arg, password: arg.password }), (data) => [createUser(data)]);
export const saveAdmin = createWriteThunk('superUsers/updateAdmin', userApi.updateAdmin, (data, arg) => [updateUser({ ...arg, ...(data || {}) })]);
export const setAdminStatus = createWriteThunk('superUsers/setAdminStatus', userApi.setAdminStatus, (data, arg) => [updateUser({ id: arg.id, status: arg.status })]);
export const removeAdmin = createWriteThunk('superUsers/deleteAdmin', userApi.deleteAdmin, (_, id) => [deleteUser(id)]);

export default users.reducer;
