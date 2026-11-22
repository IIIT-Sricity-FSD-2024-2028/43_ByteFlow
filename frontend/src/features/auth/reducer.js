// state.auth
import { combineReducers } from '@reduxjs/toolkit';
import account from './slices/accountSlice';
import login from './slices/loginSlice';
import passwordReset from './slices/passwordResetSlice';
import clock from './slices/clockSlice';

export default combineReducers({ account, login, passwordReset, clock });
