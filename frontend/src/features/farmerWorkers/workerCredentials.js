import { createAsyncThunk } from '@reduxjs/toolkit';
import { createUser, updateUser } from '../../services/endpoints';

const credentialsByRequestId = new Map();

function errorMessage(error, fallback) {
  return error?.message || fallback;
}

function safeUser(user) {
  const { password, generatedPassword, ...safe } = user || {};
  return safe;
}

function generatePassword(length = 8) {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => chars[value % chars.length]).join('');
}

export function takeWorkerCredential(requestId) {
  const value = credentialsByRequestId.get(requestId) || null;
  credentialsByRequestId.delete(requestId);
  return value;
}

export const clearWorkerCredentials = () => credentialsByRequestId.clear();

export const createWorkerAccount = createAsyncThunk(
  'farmerUsers/createWorkerAccount',
  async (worker, { requestId, rejectWithValue }) => {
    try {
      const response = await createUser(worker);
      if (response?.generatedPassword) credentialsByRequestId.set(requestId, response.generatedPassword);
      return safeUser(response);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to add worker.'));
    }
  },
);

export const resetWorkerAccountPassword = createAsyncThunk(
  'farmerUsers/resetWorkerAccountPassword',
  async (workerId, { requestId, rejectWithValue }) => {
    const password = generatePassword();
    try {
      const response = await updateUser(workerId, { password });
      credentialsByRequestId.set(requestId, password);
      return safeUser(response);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not reset the worker password.'));
    }
  },
);
