import { createMicroApp } from '../../../shared/lifecycle';
import { CatalogApp } from './CatalogApp';

export const catalogMicroApp = createMicroApp({
  id: 'catalog',
  title: 'Equipment Catalog',
  Component: CatalogApp
});

export const { id, title, mount, unmount } = catalogMicroApp;
export { CatalogApp };

if (typeof window !== 'undefined') {
  window.__MICRO_APPS__ = window.__MICRO_APPS__ || {};
  window.__MICRO_APPS__.catalog = catalogMicroApp;
}

export default catalogMicroApp;
