import React from 'react';
import ReactDOM from 'react-dom';
import { EVENTS } from './eventBus';
import { MicroAppErrorBoundary } from './errorBoundary';

export function isDomContainer(node) {
  return Boolean(node) && typeof node === 'object' && node.nodeType === 1;
}

export function assertValidMicroApp(app) {
  if (
    !app ||
    typeof app !== 'object' ||
    typeof app.id !== 'string' ||
    app.id.trim().length === 0 ||
    typeof app.mount !== 'function' ||
    typeof app.unmount !== 'function'
  ) {
    throw new TypeError('Micro-app must expose a non-empty id alongside mount and unmount functions');
  }
  return app;
}

export function createMicroApp({ id, title, Component }) {
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new TypeError('createMicroApp requires a non-empty string id');
  }
  if (typeof Component !== 'function') {
    throw new TypeError(`createMicroApp("${id}") requires a React component`);
  }

  const appId = id.trim();
  const appTitle = title || appId;
  const mountedContainers = new WeakMap();

  function reportError(rawBus, route, error) {
    const message = error && error.message ? String(error.message) : 'Micro-app render error';
    if (rawBus && typeof rawBus.publish === 'function') {
      try {
        rawBus.publish(
          EVENTS.APP_ERROR,
          { appId, message, route: route || '' },
          { source: appId }
        );
      } catch (_err) {
        return;
      }
    }
  }

  function renderIntoContainer(containerEl, record) {
    const { scope, props, resetCounter } = record;
    const effectiveBus = scope || props.bus || null;

    const handleBoundaryError = (error) => {
      reportError(props.bus, props.route, error);
      if (typeof props.onError === 'function') {
        props.onError(error, appId);
      }
    };

    const handleBoundaryRetry = () => {
      record.resetCounter += 1;
      if (typeof props.onRetry === 'function') {
        props.onRetry(appId);
      }
      renderIntoContainer(containerEl, record);
    };

    ReactDOM.render(
      <MicroAppErrorBoundary
        appId={appId}
        appTitle={appTitle}
        resetKey={`${props.route || ''}:${resetCounter}`}
        onError={handleBoundaryError}
        onRetry={handleBoundaryRetry}
      >
        <Component {...props} appId={appId} bus={effectiveBus} />
      </MicroAppErrorBoundary>,
      containerEl
    );
  }

  function mount(containerEl, props = {}) {
    if (!isDomContainer(containerEl)) {
      throw new TypeError(`Cannot mount micro-app "${appId}" into a non-Element container`);
    }

    let record = mountedContainers.get(containerEl);
    if (!record) {
      const scope =
        props.bus && typeof props.bus.createScope === 'function'
          ? props.bus.createScope(appId)
          : null;
      record = {
        scope,
        props,
        resetCounter: 0
      };
      mountedContainers.set(containerEl, record);
      containerEl.setAttribute('data-micro-app', appId);
      containerEl.setAttribute('data-mounted', 'true');
    } else {
      record.props = props;
    }

    renderIntoContainer(containerEl, record);

    return {
      appId,
      container: containerEl,
      unmount: () => unmount(containerEl)
    };
  }

  function unmount(containerEl) {
    if (!isDomContainer(containerEl)) {
      throw new TypeError(`Cannot unmount micro-app "${appId}" from a non-Element container`);
    }

    const record = mountedContainers.get(containerEl);
    // Unmount React tree before disposing scope so component cleanup effects complete safely.
    const unmounted = ReactDOM.unmountComponentAtNode(containerEl);
    if (record && record.scope) {
      record.scope.dispose();
    }

    mountedContainers.delete(containerEl);
    containerEl.removeAttribute('data-micro-app');
    containerEl.removeAttribute('data-mounted');
    return Boolean(unmounted || record);
  }

  return Object.freeze({
    id: appId,
    title: appTitle,
    mount,
    unmount
  });
}
