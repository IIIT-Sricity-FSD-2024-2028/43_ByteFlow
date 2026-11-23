// Shared hooks and components for the Super Admin pages.
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { modalClosed, sectionCleared } from './lifecycle';
import { selectUi } from './selectors';
import { hideToast, setFormError, setSaving, showToast } from './slices/uiSlice';

/** Load the page's data on mount; clear the page's state on unmount. */
export function usePage(page, load) {
  const dispatch = useDispatch();
  useEffect(() => {
    load?.(dispatch);
    return () => {
      dispatch(sectionCleared(page));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, page]);
}

/** Escape closes the open form, and the page does not scroll behind it. */
export function useModalKeys() {
  const dispatch = useDispatch();
  const open = Boolean(useSelector(selectUi).modal);
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && dispatch(modalClosed());
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [dispatch, open]);
}

/**
 * Run a write thunk. Success: close the form, toast, re-read with `reload`.
 * Failure: the message goes to the form (or a toast when no form is open).
 */
export function useWrite() {
  const dispatch = useDispatch();
  return async (thunk, success, reload) => {
    dispatch(setSaving(true));
    const result = await dispatch(thunk);
    dispatch(setSaving(false));
    if (result.error) {
      dispatch(setFormError(result.payload));
      dispatch(showToast({ message: result.payload, type: 'error' }));
      return false;
    }
    dispatch(modalClosed());
    dispatch(showToast({ message: success, type: 'success' }));
    if (reload) reload(dispatch);
    return true;
  };
}

export function useLogout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return () => {
    signOut();
    navigate('/login', { replace: true });
  };
}

export function Toast() {
  const dispatch = useDispatch();
  const toast = useSelector(selectUi).toast;
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => dispatch(hideToast()), 3000);
    return () => clearTimeout(timer);
  }, [dispatch, toast]);
  if (!toast) return null;
  return (
    <div
      className={`toast toast-${toast.type}`}
      style={{
        position: 'fixed',
        bottom: 20,
        right: 20,
        padding: '12px 24px',
        borderRadius: 8,
        fontSize: 14,
        zIndex: 1000,
        background: toast.type === 'error' ? '#DC2626' : toast.type === 'success' ? '#059669' : '#3B82F6',
        color: 'white',
      }}
    >
      {toast.message}
    </div>
  );
}
