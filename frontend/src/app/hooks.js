// Reusable selector/dispatch helpers.
//
// React Redux's own hooks are untyped here (the app is JavaScript), so these
// exist for the two things that actually help at call sites: a single import
// for the common pair, and named selectors that keep component code from
// reaching into slice shape.
import { useDispatch, useSelector, useStore } from 'react-redux';

/** Dispatch with the store's thunk types inferred from the store instance. */
export const useAppDispatch = () => useDispatch();

/** Select a slice of state. Pass a named selector from features/<area>/selectors. */
export const useAppSelector = useSelector;

/** The store itself, for the rare case that needs getState() outside a thunk. */
export const useAppStore = useStore;
