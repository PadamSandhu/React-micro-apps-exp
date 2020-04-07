import { createAppRegistry } from './registry';
import { createHostOrchestrator } from './orchestrator';
import { mountHostShell } from './HostShell';

export { createAppRegistry, createHostOrchestrator, mountHostShell };

if (typeof document !== 'undefined') {
  const rootEl = document.getElementById('micro-frontend-root');
  if (rootEl) {
    const globalApps = (typeof window !== 'undefined' && window.__MICRO_APPS__) || {};
    mountHostShell(rootEl, {
      headerApp: globalApps.header,
      routes:
        globalApps.catalog && globalApps.orders
          ? {
              '/catalog': globalApps.catalog,
              '/orders': globalApps.orders
            }
          : undefined
    });
  }
}
