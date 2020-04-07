import { createMicroApp } from '../../../shared/lifecycle';
import { HeaderApp, DEFAULT_NAV_ITEMS } from './HeaderApp';

export const headerMicroApp = createMicroApp({
  id: 'header',
  title: 'Workspace Header',
  Component: HeaderApp
});

export const { id, title, mount, unmount } = headerMicroApp;
export { HeaderApp, DEFAULT_NAV_ITEMS };

if (typeof window !== 'undefined') {
  window.__MICRO_APPS__ = window.__MICRO_APPS__ || {};
  window.__MICRO_APPS__.header = headerMicroApp;
}

export default headerMicroApp;
