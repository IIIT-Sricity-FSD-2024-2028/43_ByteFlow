// UI integration: the Provider reaches components, relevant state re-renders
// them, and unrelated state does not.
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createAppStore } from '../createStore';
import { readAccount, updateAccount } from '../../features/auth/slices/accountSlice';
import { readNotifications, readUnreadCount } from '../../features/notifications/notificationsSlice';
import { selectUser, selectUserId } from '../../features/auth/selectors';
import { selectNotifications } from '../../features/notifications/selectors';
import { useAppDispatch, useAppSelector } from '../hooks';

const USER = { id: 42, role: 'Farmer', name: 'Asha', email: 'a@example.test' };

function UserName() {
  const user = useAppSelector(selectUser);
  return <span data-testid="name">{user?.name || 'signed out'}</span>;
}

function UnreadBadge() {
  const { unread } = useAppSelector(selectNotifications);
  return <span data-testid="unread">{unread}</span>;
}

function Rename() {
  const dispatch = useAppDispatch();
  return (
    <button type="button" onClick={() => dispatch(updateAccount({ name: 'Renamed' }))}>
      rename
    </button>
  );
}

const renderWithStore = (store) =>
  render(
    <Provider store={store}>
      <UserName />
      <UnreadBadge />
      <Rename />
    </Provider>,
  );

describe('Provider wiring', () => {
  let store;
  beforeEach(() => {
    store = createAppStore();
    store.dispatch(readAccount({ user: USER }));
  });

  it('renders a component that reads from the store', () => {
    renderWithStore(store);
    expect(screen.getByTestId('name')).toHaveTextContent('Asha');
  });

  it('updates the component when its own state changes', () => {
    renderWithStore(store);
    act(() => {
      store.dispatch(updateAccount({ name: 'Renamed' }));
    });
    expect(screen.getByTestId('name')).toHaveTextContent('Renamed');
  });

  it('re-renders a component from a dispatched thunk-free action', () => {
    renderWithStore(store);
    act(() => {
      store.dispatch(readUnreadCount(7));
    });
    expect(screen.getByTestId('unread')).toHaveTextContent('7');
  });

  it('does not re-render a component for unrelated state', () => {
    // Count renders of the badge while only the auth slice changes.
    let badgeRenders = 0;
    function CountingBadge() {
      badgeRenders += 1;
      const { unread } = useAppSelector(selectNotifications);
      return <span data-testid="counting">{unread}</span>;
    }
    render(
      <Provider store={store}>
        <CountingBadge />
      </Provider>,
    );
    const initial = badgeRenders;

    act(() => {
      store.dispatch(updateAccount({ name: 'Another name' }));
      store.dispatch({ type: 'farmerTasks/none', payload: null });
    });

    expect(badgeRenders).toBe(initial);
  });

  it('gives every consumer the same user id after a role switch', () => {
    renderWithStore(store);
    act(() => {
      store.dispatch(readAccount({ user: { ...USER, id: 99, name: 'New User' } }));
    });
    expect(screen.getByTestId('name')).toHaveTextContent('New User');
    expect(selectUserId(store.getState())).toBe(99);
  });

  it('shows the signed-out state after logout', () => {
    renderWithStore(store);
    act(() => {
      store.dispatch({ type: 'account/sessionEnded' });
    });
    expect(screen.getByTestId('name')).toHaveTextContent('signed out');
  });

  it('renders notification rows pushed by an action', () => {
    function RowCount() {
      const { items } = useAppSelector(selectNotifications);
      return <span data-testid="rows">{items.length}</span>;
    }
    render(
      <Provider store={store}>
        <RowCount />
      </Provider>,
    );
    expect(screen.getByTestId('rows')).toHaveTextContent('0');
    act(() => {
      store.dispatch(readNotifications([{ id: 1, title: 'A', read: false }]));
    });
    expect(screen.getByTestId('rows')).toHaveTextContent('1');
  });
});
