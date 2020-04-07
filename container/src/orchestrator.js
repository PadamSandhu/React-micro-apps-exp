import React from 'react';
import ReactDOM from 'react-dom';
import { EVENTS, createEventBus } from '../../shared/eventBus';
import { FaultCard } from '../../shared/errorBoundary';
import { assertValidMicroApp, isDomContainer } from '../../shared/lifecycle';

function validateRouteMap(routes) {
  if (!routes || typeof routes !== 'object' || Array.isArray(routes)) {
    throw new TypeError('Orchestrator requires a route-to-micro-app mapping object');
  }
  const entries = Object.keys(routes);
  if (entries.length === 0) {
    throw new TypeError('Orchestrator requires at least one configured route');
  }
  const normalized = {};
  entries.forEach((route) => {
    if (!route.startsWith('/')) {
      throw new TypeError(`Route key "${route}" must begin with "/"`);
    }
    normalized[route] = assertValidMicroApp(routes[route]);
  });
  return normalized;
}

export function createHostOrchestrator({
  headerSlot,
  contentSlot,
  headerApp,
  routes,
  bus: providedBus,
  initialRoute = '/catalog',
  navItems,
  routeProps = {},
  onRouteError
}) {
  if (!isDomContainer(headerSlot) || !isDomContainer(contentSlot)) {
    throw new TypeError('Orchestrator requires valid DOM Elements for headerSlot and contentSlot');
  }
  if (headerSlot === contentSlot) {
    throw new TypeError('headerSlot and contentSlot must be distinct DOM Elements');
  }

  const validatedHeader = assertValidMicroApp(headerApp);
  const validatedRoutes = validateRouteMap(routes);
  const bus = providedBus || createEventBus(undefined, { route: initialRoute });
  const hostScope = bus.createScope('container');

  let started = false;
  let headerMounted = false;
  let headerMountCount = 0;
  let activeRoute = null;
  let activeApp = null;
  let activeRouteHealthy = false;

  const derivedNavItems =
    Array.isArray(navItems) && navItems.length > 0
      ? navItems
      : Object.keys(validatedRoutes).map((route) => ({
          route,
          label:
            validatedRoutes[route].title ||
            route.replace(/^\//, '').replace(/^\w/, (ch) => ch.toUpperCase())
        }));

  function publishHostError(appId, route, error) {
    const message = error && error.message ? String(error.message) : 'Micro-app lifecycle failure';
    try {
      bus.publish(
        EVENTS.APP_ERROR,
        { appId, message, route: route || '' },
        { source: 'container' }
      );
    } catch (_err) {
      return;
    }
  }

  function renderSlotFault(slotEl, appId, appTitle, error, onRetry) {
    const message = error && error.message ? String(error.message) : 'Failed to mount micro-app';
    slotEl.setAttribute('data-micro-fault', appId);
    ReactDOM.render(
      <FaultCard appId={appId} appTitle={appTitle} message={message} onRetry={onRetry} />,
      slotEl
    );
  }

  function clearSlotFault(slotEl) {
    if (slotEl.hasAttribute('data-micro-fault')) {
      ReactDOM.unmountComponentAtNode(slotEl);
      slotEl.removeAttribute('data-micro-fault');
    }
  }

  function unmountActiveContent() {
    clearSlotFault(contentSlot);
    if (!activeApp) {
      return;
    }
    const outgoing = activeApp;
    activeApp = null;
    try {
      outgoing.unmount(contentSlot);
    } catch (error) {
      ReactDOM.unmountComponentAtNode(contentSlot);
      contentSlot.innerHTML = '';
      contentSlot.removeAttribute('data-micro-app');
      contentSlot.removeAttribute('data-mounted');
      publishHostError(outgoing.id, activeRoute, error);
    }
  }

  function mountRoute(route, options = {}) {
    const nextApp = validatedRoutes[route] || null;
    if (!nextApp) {
      unmountActiveContent();
      activeRoute = route;
      activeRouteHealthy = false;
      const notFoundErr = new Error(`No micro-app registered for route "${route}"`);
      publishHostError('router', route, notFoundErr);
      renderSlotFault(contentSlot, 'router', route, notFoundErr, null);
      return false;
    }

    if (
      activeRoute === route &&
      activeApp === nextApp &&
      activeRouteHealthy &&
      !options.force
    ) {
      return true;
    }

    unmountActiveContent();
    activeRoute = route;
    activeApp = nextApp;
    activeRouteHealthy = true;

    const customProps =
      typeof routeProps === 'function' ? routeProps(route, nextApp) : routeProps[route] || {};

    try {
      nextApp.mount(contentSlot, {
        ...customProps,
        bus,
        route,
        onError(error) {
          activeRouteHealthy = false;
          if (typeof onRouteError === 'function') {
            onRouteError(error, nextApp.id, route);
          }
        }
      });
      return true;
    } catch (error) {
      activeRouteHealthy = false;
      activeApp = null;
      publishHostError(nextApp.id, route, error);
      if (typeof onRouteError === 'function') {
        onRouteError(error, nextApp.id, route);
      }
      renderSlotFault(contentSlot, nextApp.id, nextApp.title, error, () => {
        mountRoute(route, { force: true });
      });
      return false;
    }
  }

  function mountPersistentHeader() {
    clearSlotFault(headerSlot);
    try {
      validatedHeader.mount(headerSlot, {
        bus,
        routes: derivedNavItems,
        onError(error) {
          if (typeof onRouteError === 'function') {
            onRouteError(error, validatedHeader.id, 'header');
          }
        }
      });
      headerMounted = true;
      headerMountCount += 1;
    } catch (error) {
      headerMounted = false;
      publishHostError(validatedHeader.id, 'header', error);
      renderSlotFault(headerSlot, validatedHeader.id, validatedHeader.title, error, () => {
        mountPersistentHeader();
      });
    }
  }

  function start() {
    if (started) {
      return api;
    }
    started = true;

    mountPersistentHeader();

    hostScope.subscribe(EVENTS.NAVIGATE, (payload) => {
      mountRoute(payload.route);
    });

    if (bus.getState().route !== initialRoute) {
      hostScope.publish(EVENTS.NAVIGATE, { route: initialRoute });
    } else {
      mountRoute(initialRoute);
    }

    return api;
  }

  function navigate(route) {
    if (!started) {
      throw new Error('Cannot navigate before orchestrator.start() has been called');
    }
    hostScope.publish(EVENTS.NAVIGATE, { route });
  }

  function stop() {
    if (!started) {
      return;
    }
    hostScope.dispose();
    unmountActiveContent();

    clearSlotFault(headerSlot);
    if (headerMounted) {
      try {
        validatedHeader.unmount(headerSlot);
      } catch (_err) {
        ReactDOM.unmountComponentAtNode(headerSlot);
        headerSlot.innerHTML = '';
      }
      headerMounted = false;
    }

    activeRoute = null;
    activeRouteHealthy = false;
    started = false;
  }

  function getDiagnostics() {
    return {
      started,
      headerMounted,
      headerMountCount,
      activeRoute,
      activeAppId: activeApp ? activeApp.id : null,
      activeRouteHealthy
    };
  }

  const api = {
    bus,
    start,
    navigate,
    stop,
    getDiagnostics
  };

  return api;
}
