// The four CRUD reducers every repository slice uses.
// `key` is the field that identifies a record (supervisors use userId).

export const createRecord = (key = 'id') => (state, { payload }) => {
  const index = state.items.findIndex((item) => item[key] === payload[key]);
  if (index === -1) state.items.push(payload);
  else state.items[index] = payload;
};

export const readRecords = () => (state, { payload }) => {
  state.items = Array.isArray(payload) ? payload : [];
};

export const updateRecord = (key = 'id') => (state, { payload }) => {
  const item = state.items.find((record) => record[key] === payload[key]);
  if (item) Object.assign(item, payload);
  // `current` is the record open in a modal.
  if (state.current && state.current[key] === payload[key]) Object.assign(state.current, payload);
};

export const deleteRecord = (key = 'id') => (state, { payload: id }) => {
  state.items = state.items.filter((record) => record[key] !== id);
  if (state.current && state.current[key] === id) state.current = null;
};
