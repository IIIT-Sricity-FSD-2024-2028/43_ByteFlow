// The Operations Admin's repository slices use the shared factory.
import { createRepositorySlice as createShared } from '../../shared/repositorySlice';
import { addClearCases, modalClosed } from '../lifecycle';

export const createRepositorySlice = ({ key, ...options }) =>
  createShared({
    ...options,
    select: (state) => state.operationsAdmin[key],
    lifecycle: { addClearCases, closeAction: modalClosed },
  });
