import React from 'react';
import { act, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { EVENTS, createEventBus } from '../shared/eventBus';
import { createMicroApp } from '../shared/lifecycle';
import { headerMicroApp } from '../apps/header/src';
import { catalogMicroApp } from '../apps/catalog/src';
import { ordersMicroApp } from '../apps/orders/src';
import { mountHostShell } from '../container/src/HostShell';
import { resolveAssetPath } from '../scripts/serve';

describe('micro-app ErrorBoundary & host lifecycle fault isolation', () => {
  let rootEl;
  let bus;
  let shell;
  let consoleErrorSpy;

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    rootEl = document.createElement('div');
    document.body.appendChild(rootEl);
    bus = createEventBus(window);
  });

  afterEach(() => {
    if (shell) {
      act(() => {
        shell.destroy();
      });
      shell = null;
    }
    bus.destroy();
    if (rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
    consoleErrorSpy.mockRestore();
  });

  test('isolates React render crashes inside a micro-app without unmounting persistent header and supports retry recovery', () => {
    let shouldCrash = true;

    const unstableAnalyticsApp = createMicroApp({
      id: 'analytics',
      title: 'Analytics Panel',
      Component: function AnalyticsPanel() {
        if (shouldCrash) {
          throw new Error('Telemetry stream deserialization failed');
        }
        return <div data-testid="analytics-healthy">Analytics stream active</div>;
      }
    });

    const recordedErrors = [];
    bus.subscribe(EVENTS.APP_ERROR, (payload) => {
      recordedErrors.push(payload);
    });

    act(() => {
      shell = mountHostShell(rootEl, {
        bus,
        headerApp: headerMicroApp,
        routes: {
          '/catalog': catalogMicroApp,
          '/orders': ordersMicroApp,
          '/analytics': unstableAnalyticsApp
        },
        initialRoute: '/catalog'
      });
    });

    const headerQueries = within(shell.headerSlot);
    const headerElBefore = headerQueries.getByTestId('persistent-header');
    fireEvent.change(headerQueries.getByTestId('header-session-note'), {
      target: { value: 'Survives crash' }
    });

    fireEvent.click(headerQueries.getByTestId('nav-link-analytics'));

    const faultAlert = within(shell.contentSlot).getByTestId('fault-boundary-analytics');
    expect(faultAlert).toHaveAttribute('role', 'alert');
    expect(faultAlert).toHaveTextContent('Telemetry stream deserialization failed');
    expect(recordedErrors).toEqual([
      {
        appId: 'analytics',
        message: 'Telemetry stream deserialization failed',
        route: '/analytics'
      }
    ]);

    expect(headerQueries.getByTestId('persistent-header')).toBe(headerElBefore);
    expect(headerQueries.getByTestId('header-session-note')).toHaveValue('Survives crash');

    shouldCrash = false;
    fireEvent.click(within(faultAlert).getByText('Retry module'));

    expect(within(shell.contentSlot).getByTestId('analytics-healthy')).toHaveTextContent(
      'Analytics stream active'
    );
    expect(headerQueries.getByTestId('persistent-header')).toBe(headerElBefore);
  });

  test('isolates synchronous mount/unmount exceptions and unknown routes while allowing clean navigation away', () => {
    let failMount = true;

    const brokenLifecycleApp = {
      id: 'legacy-widget',
      title: 'Legacy Widget',
      mount(slotEl) {
        if (failMount) {
          throw new Error('Legacy bundle bootstrap failed');
        }
        slotEl.innerHTML = '<div data-testid="legacy-recovered">Legacy mounted</div>';
      },
      unmount(slotEl) {
        slotEl.innerHTML = '';
        throw new Error('Legacy teardown exception');
      }
    };

    act(() => {
      shell = mountHostShell(rootEl, {
        bus,
        headerApp: headerMicroApp,
        routes: {
          '/catalog': catalogMicroApp,
          '/orders': ordersMicroApp,
          '/legacy': brokenLifecycleApp
        },
        initialRoute: '/legacy'
      });
    });

    const headerQueries = within(shell.headerSlot);
    const headerEl = headerQueries.getByTestId('persistent-header');

    const faultCard = within(shell.contentSlot).getByTestId('fault-boundary-legacy-widget');
    expect(faultCard).toHaveTextContent('Legacy bundle bootstrap failed');
    expect(headerQueries.getByTestId('persistent-header')).toBe(headerEl);

    failMount = false;
    fireEvent.click(within(faultCard).getByText('Retry module'));
    expect(within(shell.contentSlot).getByTestId('legacy-recovered')).toBeInTheDocument();

    fireEvent.click(headerQueries.getByTestId('nav-link-orders'));
    expect(within(shell.contentSlot).getByTestId('orders-app')).toBeInTheDocument();
    expect(headerQueries.getByTestId('persistent-header')).toBe(headerEl);

    act(() => {
      shell.orchestrator.navigate('/unregistered-route');
    });
    expect(within(shell.contentSlot).getByTestId('fault-boundary-router')).toHaveTextContent(
      'No micro-app registered for route "/unregistered-route"'
    );

    fireEvent.click(headerQueries.getByTestId('nav-link-catalog'));
    expect(within(shell.contentSlot).getByTestId('catalog-app')).toBeInTheDocument();
    expect(headerQueries.getByTestId('persistent-header')).toBe(headerEl);
  });

  test('isolates corrupted CatalogApp routeProps and blocks path traversal in static server', () => {
    act(() => {
      shell = mountHostShell(rootEl, {
        bus,
        routeProps: {
          '/catalog': { products: null }
        },
        initialRoute: '/catalog'
      });
    });

    const headerQueries = within(shell.headerSlot);
    expect(within(shell.contentSlot).getByTestId('fault-boundary-catalog')).toHaveTextContent(
      'Catalog products dataset must be an array'
    );

    fireEvent.click(headerQueries.getByTestId('nav-link-orders'));
    expect(within(shell.contentSlot).getByTestId('orders-app')).toBeInTheDocument();

    expect(resolveAssetPath('/../../package.json')).toBeNull();
    expect(resolveAssetPath('/%2e%2e/%2e%2e/package.json')).toBeNull();
    expect(resolveAssetPath('/%E0%A4%A')).toBeNull();
  });
});
