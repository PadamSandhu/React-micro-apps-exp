import React, { useEffect, useState } from 'react';
import { EVENTS, buildCartPayload, formatCents } from '../../../shared/eventBus';
import './orders.css';

export const SEEDED_ORDERS = Object.freeze([
  Object.freeze({
    id: 'ORD-1041',
    placedBy: 'Alex Morgan',
    itemCount: 1,
    totalCents: 18000,
    status: 'Delivered',
    summary: 'Thunderbolt 3 Workstation Dock (x1)'
  })
]);

export function OrdersApp({ bus, initialOrders = SEEDED_ORDERS }) {
  if (!Array.isArray(initialOrders)) {
    throw new TypeError('Orders initialOrders prop must be an array');
  }

  const snapshot = bus && typeof bus.getState === 'function' ? bus.getState() : null;

  const [cart, setCart] = useState(() =>
    snapshot ? snapshot.cart : { items: [], itemCount: 0, totalCents: 0 }
  );
  const [auth, setAuth] = useState(() =>
    snapshot
      ? snapshot.auth
      : { authenticated: true, user: { id: 'usr-101', name: 'Alex Morgan', role: 'member' } }
  );
  const [notifications, setNotifications] = useState(() =>
    snapshot ? snapshot.notifications : { unreadCount: 0, lastMessage: '' }
  );
  const [orders, setOrders] = useState(() => initialOrders.slice());

  useEffect(() => {
    if (!bus || typeof bus.subscribe !== 'function') {
      return undefined;
    }

    const unsubCart = bus.subscribe(EVENTS.CART_UPDATED, (nextCart) => {
      setCart(nextCart);
    });
    const unsubAuth = bus.subscribe(EVENTS.AUTH_CHANGED, (nextAuth) => {
      setAuth(nextAuth);
    });
    const unsubNotif = bus.subscribe(EVENTS.NOTIFICATIONS_UPDATED, (nextNotif) => {
      setNotifications(nextNotif);
    });

    return () => {
      unsubCart();
      unsubAuth();
      unsubNotif();
    };
  }, [bus]);

  function handlePlaceOrder() {
    if (!auth.authenticated || !auth.user || cart.itemCount === 0) {
      return;
    }

    const nextNumber = 1041 + orders.length;
    const newOrder = {
      id: `ORD-${nextNumber}`,
      placedBy: auth.user.name,
      itemCount: cart.itemCount,
      totalCents: cart.totalCents,
      status: 'Submitted',
      summary: cart.items.map((item) => `${item.name} (x${item.quantity})`).join(', ')
    };

    const emptyCart = buildCartPayload([]);
    const nextNotification = {
      unreadCount: notifications.unreadCount + 1,
      lastMessage: `Order ${newOrder.id} submitted`
    };

    setOrders((prev) => [newOrder, ...prev]);
    setCart(emptyCart);
    setNotifications(nextNotification);

    if (bus && typeof bus.publish === 'function') {
      bus.publish(EVENTS.CART_UPDATED, emptyCart);
      bus.publish(EVENTS.NOTIFICATIONS_UPDATED, nextNotification);
    }
  }

  function handleDismissNotifications() {
    const cleared = { unreadCount: 0, lastMessage: '' };
    setNotifications(cleared);
    if (bus && typeof bus.publish === 'function') {
      bus.publish(EVENTS.NOTIFICATIONS_UPDATED, cleared);
    }
  }

  function handleBackToCatalog() {
    if (bus && typeof bus.publish === 'function') {
      bus.publish(EVENTS.NAVIGATE, { route: '/catalog' });
    }
  }

  const canSubmit = Boolean(auth.authenticated && auth.user && cart.itemCount > 0);

  return (
    <section
      className="mf-orders"
      aria-labelledby="mf-orders-heading"
      data-testid="orders-app"
    >
      <div className="mf-orders__header">
        <h1 id="mf-orders-heading" className="mf-orders__title">
          Orders &amp; Fulfillment
        </h1>
        <button
          type="button"
          className="mf-orders__back-btn"
          data-testid="orders-back-catalog"
          onClick={handleBackToCatalog}
        >
          Back to Catalog
        </button>
      </div>

      {notifications.unreadCount > 0 && (
        <div className="mf-orders__banner" role="status" data-testid="orders-notification-banner">
          <span>
            {notifications.lastMessage || `${notifications.unreadCount} unread order updates`}
          </span>
          <button
            type="button"
            className="mf-orders__dismiss-btn"
            data-testid="orders-clear-notifications"
            onClick={handleDismissNotifications}
          >
            Mark read
          </button>
        </div>
      )}

      <div className="mf-orders__draft" data-testid="orders-draft-panel">
        <h2 className="mf-orders__subtitle">Pending Requisition Draft</h2>
        {cart.items.length === 0 ? (
          <p className="mf-orders__empty" data-testid="orders-empty-draft">
            No items in draft. Add equipment from the catalog to submit a requisition.
          </p>
        ) : (
          <ul className="mf-orders__draft-items" data-testid="orders-draft-list">
            {cart.items.map((item) => (
              <li key={item.id} className="mf-orders__draft-row">
                <span>
                  {item.name} &times; {item.quantity}
                </span>
                <span>{formatCents(item.priceCents * item.quantity)}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mf-orders__draft-footer">
          <span className="mf-orders__total" data-testid="orders-draft-total">
            Draft Total: {formatCents(cart.totalCents)}
          </span>
          <button
            type="button"
            className="mf-orders__submit-btn"
            data-testid="orders-submit-btn"
            disabled={!canSubmit}
            onClick={handlePlaceOrder}
          >
            Submit Order
          </button>
        </div>

        {!auth.authenticated && (
          <p className="mf-orders__auth-warning" data-testid="orders-auth-warning">
            Sign in from the workspace header to submit orders.
          </p>
        )}
      </div>

      <div className="mf-orders__history">
        <h2 className="mf-orders__subtitle">Recent Orders</h2>
        <ul className="mf-orders__list" data-testid="orders-history-list">
          {orders.map((order) => (
            <li
              key={order.id}
              className="mf-orders__row"
              data-testid={`order-row-${order.id}`}
            >
              <div>
                <strong className="mf-orders__order-id">{order.id}</strong>
                <span className="mf-orders__meta"> &middot; {order.placedBy}</span>
                <p className="mf-orders__summary">{order.summary}</p>
              </div>
              <div className="mf-orders__row-right">
                <span className="mf-orders__status">{order.status}</span>
                <span className="mf-orders__amount">{formatCents(order.totalCents)}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
