import { createEventBus } from '../../shared/eventBus';
import { isDomContainer } from '../../shared/lifecycle';
import { headerMicroApp } from '../../apps/header/src';
import { catalogMicroApp } from '../../apps/catalog/src';
import { ordersMicroApp } from '../../apps/orders/src';
import { createHostOrchestrator } from './orchestrator';
import './container.css';

export function mountHostShell(rootEl, options = {}) {
  if (!isDomContainer(rootEl)) {
    throw new TypeError('mountHostShell requires a valid DOM Element root');
  }

  const doc = rootEl.ownerDocument || document;
  const shellEl = doc.createElement('div');
  shellEl.className = 'mf-shell';
  shellEl.setAttribute('data-testid', 'host-shell');

  const headerSlot = doc.createElement('div');
  headerSlot.id = 'micro-slot-header';
  headerSlot.className = 'mf-shell__header-slot';
  headerSlot.setAttribute('data-testid', 'slot-header');

  const contentSlot = doc.createElement('main');
  contentSlot.id = 'micro-slot-content';
  contentSlot.className = 'mf-shell__content-slot';
  contentSlot.setAttribute('data-testid', 'slot-content');

  shellEl.appendChild(headerSlot);
  shellEl.appendChild(contentSlot);
  rootEl.innerHTML = '';
  rootEl.appendChild(shellEl);

  const initialRoute = options.initialRoute || '/catalog';
  const bus =
    options.bus ||
    createEventBus(doc.defaultView || (typeof window !== 'undefined' ? window : undefined), {
      route: initialRoute
    });

  const orchestrator = createHostOrchestrator({
    headerSlot,
    contentSlot,
    headerApp: options.headerApp || headerMicroApp,
    routes: options.routes || {
      '/catalog': catalogMicroApp,
      '/orders': ordersMicroApp
    },
    bus,
    initialRoute,
    navItems: options.navItems,
    routeProps: options.routeProps,
    onRouteError: options.onRouteError
  });

  orchestrator.start();

  return {
    bus,
    orchestrator,
    headerSlot,
    contentSlot,
    destroy() {
      orchestrator.stop();
      if (shellEl.parentNode === rootEl) {
        rootEl.removeChild(shellEl);
      }
    }
  };
}
