import { createMicroApp } from '../../../shared/lifecycle';
import { OrdersApp } from './OrdersApp';

export const ordersMicroApp = createMicroApp({
  id: 'orders',
  title: 'Orders & Fulfillment',
  Component: OrdersApp
});

export const { id, title, mount, unmount } = ordersMicroApp;
export { OrdersApp };

if (typeof window !== 'undefined') {
  window.__MICRO_APPS__ = window.__MICRO_APPS__ || {};
  window.__MICRO_APPS__.orders = ordersMicroApp;
}

export default ordersMicroApp;
