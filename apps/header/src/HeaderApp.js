import React, { useEffect, useState } from 'react';
import { EVENTS, formatCents } from '../../../shared/eventBus';
import './header.css';

export const DEFAULT_NAV_ITEMS = Object.freeze([
  Object.freeze({ route: '/catalog', label: 'Catalog' }),
  Object.freeze({ route: '/orders', label: 'Orders' })
]);

const DEFAULT_USER = Object.freeze({
  id: 'usr-101',
  name: 'Alex Morgan',
  role: 'member'
});

export function HeaderApp({ bus, routes = DEFAULT_NAV_ITEMS }) {
  const snapshot = bus && typeof bus.getState === 'function' ? bus.getState() : null;

  const [activeRoute, setActiveRoute] = useState(() =>
    snapshot ? snapshot.route : '/catalog'
  );
  const [cart, setCart] = useState(() =>
    snapshot ? snapshot.cart : { items: [], itemCount: 0, totalCents: 0 }
  );
  const [notifications, setNotifications] = useState(() =>
    snapshot ? snapshot.notifications : { unreadCount: 0, lastMessage: '' }
  );
  const [auth, setAuth] = useState(() =>
    snapshot ? snapshot.auth : { authenticated: true, user: DEFAULT_USER }
  );
  const [workspaceNote, setWorkspaceNote] = useState('');

  useEffect(() => {
    if (!bus || typeof bus.subscribe !== 'function') {
      return undefined;
    }

    const unsubNav = bus.subscribe(EVENTS.NAVIGATE, (payload) => {
      setActiveRoute(payload.route);
    });
    const unsubCart = bus.subscribe(EVENTS.CART_UPDATED, (payload) => {
      setCart(payload);
    });
    const unsubNotif = bus.subscribe(EVENTS.NOTIFICATIONS_UPDATED, (payload) => {
      setNotifications(payload);
    });
    const unsubAuth = bus.subscribe(EVENTS.AUTH_CHANGED, (payload) => {
      setAuth(payload);
    });

    return () => {
      unsubNav();
      unsubCart();
      unsubNotif();
      unsubAuth();
    };
  }, [bus]);

  function handleNavigate(route) {
    setActiveRoute(route);
    if (bus && typeof bus.publish === 'function') {
      bus.publish(EVENTS.NAVIGATE, { route });
    }
  }

  function handleToggleAuth() {
    const nextAuth = auth.authenticated
      ? { authenticated: false, user: null }
      : { authenticated: true, user: { ...DEFAULT_USER } };

    setAuth(nextAuth);
    if (bus && typeof bus.publish === 'function') {
      bus.publish(EVENTS.AUTH_CHANGED, nextAuth);
    }
  }

  return (
    <header className="mf-header" data-testid="persistent-header">
      <div className="mf-header__inner">
        <div className="mf-header__left">
          <span className="mf-header__brand">Hardware Ops</span>
          <nav className="mf-header__nav" aria-label="Primary">
            {routes.map((item) => {
              const isCurrent = activeRoute === item.route;
              const slug = item.route.replace(/^\//, '') || 'root';
              return (
                <button
                  key={item.route}
                  type="button"
                  className="mf-header__nav-link"
                  aria-current={isCurrent ? 'page' : undefined}
                  data-testid={`nav-link-${slug}`}
                  onClick={() => handleNavigate(item.route)}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mf-header__right">
          <input
            type="text"
            className="mf-header__note-input"
            aria-label="Workspace session note"
            placeholder="Session note..."
            data-testid="header-session-note"
            value={workspaceNote}
            onChange={(event) => setWorkspaceNote(event.target.value)}
          />

          <button
            type="button"
            className="mf-header__cart-pill"
            data-testid="header-cart-badge"
            onClick={() => handleNavigate('/orders')}
          >
            Draft: {cart.itemCount} ({formatCents(cart.totalCents)})
          </button>

          <span
            className="mf-header__notif-pill"
            aria-label={`Unread notifications: ${notifications.unreadCount}`}
            data-testid="header-notifications-badge"
          >
            Alerts: {notifications.unreadCount}
          </span>

          <button
            type="button"
            className="mf-header__auth-btn"
            data-testid="header-auth-toggle"
            onClick={handleToggleAuth}
          >
            {auth.authenticated && auth.user ? `Sign out (${auth.user.name})` : 'Sign in'}
          </button>
        </div>
      </div>
    </header>
  );
}
