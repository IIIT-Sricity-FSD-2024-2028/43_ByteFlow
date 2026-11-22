// The developer-only test date. It was in sessionStorage before.
import { createSlice } from '@reduxjs/toolkit';

const clockSlice = createSlice({
  name: 'clock',
  initialState: { testDate: '' },
  reducers: {
    setClockDate(state, { payload }) {
      state.testDate = payload || '';
    },
  },
});

export const { setClockDate } = clockSlice.actions;
export default clockSlice.reducer;
