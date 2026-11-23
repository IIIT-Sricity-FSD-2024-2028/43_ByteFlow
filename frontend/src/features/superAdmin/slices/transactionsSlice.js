// Repository: Payment. Farmers create payments; the Super Admin only reads them.
import { transactionApi } from '../api';
import { createRepositorySlice } from '../../shared/repositorySlice';
import { addClearCases, modalClosed } from '../lifecycle';

const transactions = createRepositorySlice({
  name: 'superTransactions',
  select: (state) => state.superAdmin.transactions,
  getOne: transactionApi.get,
  lifecycle: { addClearCases, closeAction: modalClosed },
  sections: ['dashboard', 'payments', 'transaction'],
});

export const {
  create: createTransaction,
  read: readTransactions,
  update: updateTransaction,
  delete: deleteTransaction,
} = transactions.actions;

export const fetchTransactions = (manual) => transactions.fetchList({ call: transactionApi.list, manual });
export const fetchTransaction = transactions.fetchOne;

export default transactions.reducer;
