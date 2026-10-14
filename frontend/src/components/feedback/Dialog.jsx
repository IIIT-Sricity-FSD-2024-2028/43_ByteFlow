/**
 * Dialog/modal system — React port of frontend_V0/global/dialog.js.
 * Same API: alert/confirm/prompt/success/error/warning/info/confirmDestructive
 * plus dialogAlert/dialogConfirm/dialogPrompt aliases. Backdrop-click + Esc
 * cancel, Enter confirms. Mount <DialogHost /> once; use window.dialog.
 */
import { useCallback, useEffect, useState } from 'react';

let showDialogFn = null;
let hideDialogFn = null;

const ICONS = {
  success: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  error: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  ),
  warning: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  info: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
  question: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
};

const COLORS = {
  success: { bg: '#DCFCE7', color: '#15803D' },
  error: { bg: '#FEE2E2', color: '#DC2626' },
  warning: { bg: '#FEF3C7', color: '#D97706' },
  info: { bg: '#DBEAFE', color: '#1D4ED8' },
  question: { bg: '#E0E7FF', color: '#4F46E5' },
};

function buildDialogApi(show, hide) {
  const alert = (message, options = {}) =>
    new Promise((resolve) => {
      show({
        type: options.type || 'info',
        title: options.title || '',
        message,
        confirmText: options.confirmText || 'OK',
        showCancel: false,
        onConfirm: resolve,
        width: options.width || '400px',
      });
    });

  const confirm = (message, options = {}) =>
    new Promise((resolve) => {
      show({
        type: options.type || 'question',
        title: options.title || 'Confirm',
        message,
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        showCancel: true,
        destructive: options.destructive || false,
        onConfirm: () => resolve(true),
        onCancel: () => resolve(false),
        width: options.width || '400px',
      });
    });

  const prompt = (message, defaultValue, options = {}) =>
    new Promise((resolve) => {
      show({
        type: options.type || 'question',
        title: options.title || 'Enter Value',
        message,
        confirmText: options.confirmText || 'Submit',
        cancelText: options.cancelText || 'Cancel',
        showCancel: true,
        showInput: true,
        inputPlaceholder: options.placeholder || '',
        inputValue: defaultValue || '',
        onConfirm: (value) => resolve(value),
        onCancel: () => resolve(null),
        width: options.width || '400px',
      });
    });

  const api = {
    show,
    hide,
    alert,
    confirm,
    prompt,
    success: (message, options = {}) => alert(message, { ...options, type: 'success' }),
    error: (message, options = {}) => alert(message, { ...options, type: 'error' }),
    warning: (message, options = {}) => alert(message, { ...options, type: 'warning' }),
    info: (message, options = {}) => alert(message, { ...options, type: 'info' }),
    confirmDestructive: (message, options = {}) =>
      confirm(message, { ...options, destructive: true, type: 'error' }),
  };
  return api;
}

export function DialogHost() {
  const [dialog, setDialog] = useState(null);
  const [inputValue, setInputValue] = useState('');

  const hide = useCallback((callback) => {
    setDialog(null);
    if (callback) setTimeout(callback, 200);
  }, []);

  const show = useCallback(
    (options) => {
      setInputValue(options.inputValue || '');
      setDialog({ ...options, type: options.type || 'info' });
    },
    [],
  );

  useEffect(() => {
    showDialogFn = show;
    hideDialogFn = hide;
    const api = buildDialogApi(show, hide);
    window.dialog = api;
    window.dialogAlert = api.alert.bind(api);
    window.dialogConfirm = api.confirm.bind(api);
    window.dialogPrompt = api.prompt.bind(api);
    return () => {
      if (showDialogFn === show) showDialogFn = null;
      if (hideDialogFn === hide) hideDialogFn = null;
    };
  }, [show, hide]);

  useEffect(() => {
    if (!dialog) return;
    const handleKeydown = (e) => {
      if (e.key === 'Escape') {
        hide(dialog.onCancel);
      } else if (e.key === 'Enter') {
        if (dialog.showInput) {
          hide(() => dialog.onConfirm && dialog.onConfirm(inputValue));
        } else {
          hide(() => dialog.onConfirm && dialog.onConfirm());
        }
      }
    };
    document.addEventListener('keydown', handleKeydown);
    return () => document.removeEventListener('keydown', handleKeydown);
  }, [dialog, inputValue, hide]);

  if (!dialog) return null;

  const color = COLORS[dialog.type] || COLORS.info;
  const icon = ICONS[dialog.type] || ICONS.info;
  const confirmClass = dialog.destructive ? 'dialog-btn dialog-btn-danger' : 'dialog-btn dialog-btn-primary';

  const handleConfirm = () => {
    if (dialog.showInput) {
      const v = inputValue;
      hide(() => dialog.onConfirm && dialog.onConfirm(v));
    } else {
      hide(() => dialog.onConfirm && dialog.onConfirm());
    }
  };

  return (
    <div
      id="dialogContainer"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div className="dialog-backdrop" onClick={() => hide(dialog.onCancel)} />
      <div
        className="dialog-modal dialog-modal-active"
        style={dialog.width && dialog.width !== 'auto' ? { maxWidth: dialog.width } : undefined}
      >
        <div className="dialog-icon-wrapper" style={{ background: color.bg }}>
          <div className="dialog-icon" style={{ color: color.color }}>
            {icon}
          </div>
        </div>
        {dialog.title ? <h3 className="dialog-title">{dialog.title}</h3> : null}
        <p className="dialog-message">{dialog.message}</p>
        {dialog.showInput ? (
          <div className="dialog-input-wrapper">
            <input
              type="text"
              className="dialog-input"
              placeholder={dialog.inputPlaceholder || ''}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              autoFocus
            />
          </div>
        ) : null}
        <div className="dialog-actions">
          {dialog.showCancel ? (
            <button className="dialog-btn dialog-btn-secondary" onClick={() => hide(dialog.onCancel)}>
              {dialog.cancelText || 'Cancel'}
            </button>
          ) : null}
          <button className={confirmClass} onClick={handleConfirm} autoFocus={!dialog.showInput}>
            {dialog.confirmText || 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}

const dialogProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === 'show' && showDialogFn) return showDialogFn;
      if (prop === 'hide' && hideDialogFn) return hideDialogFn;
      return (...args) => {
        if (window.dialog && window.dialog !== dialogProxy && typeof window.dialog[prop] === 'function') {
          return window.dialog[prop](...args);
        }
        return Promise.resolve(prop === 'confirm' ? false : prop === 'prompt' ? null : undefined);
      };
    },
  },
);

export const dialog = dialogProxy;
export const dialogAlert = (...args) => window.dialogAlert(...args);
export const dialogConfirm = (...args) => window.dialogConfirm(...args);
export const dialogPrompt = (...args) => window.dialogPrompt(...args);

export default DialogHost;
