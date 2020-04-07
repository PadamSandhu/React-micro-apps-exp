import React, { useEffect } from 'react';
import { act } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { EVENTS, createEventBus } from '../shared/eventBus';
import { assertValidMicroApp, createMicroApp } from '../shared/lifecycle';
import { createAppRegistry } from '../container/src/registry';

describe('shared/lifecycle & container/registry', () => {
  let containerEl;
  let bus;

  beforeEach(() => {
    containerEl = document.createElement('div');
    document.body.appendChild(containerEl);
    bus = createEventBus(window);
  });

  afterEach(() => {
    bus.destroy();
    if (containerEl.parentNode) {
      containerEl.parentNode.removeChild(containerEl);
    }
  });

  test('enforces mount/unmount DOM contracts and cleans up leaked scoped listeners on unmount', () => {
    let receivedCount = 0;

    function LeakyWidget({ bus: scopedBus, label }) {
      useEffect(() => {
        // Intentionally omit return cleanup to verify scope disposal on unmount.
        scopedBus.subscribe(EVENTS.NAVIGATE, () => {
          receivedCount += 1;
        });
      }, [scopedBus]);

      return <div data-testid="leaky-widget">{label}</div>;
    }

    const widgetApp = createMicroApp({
      id: 'leaky-widget',
      title: 'Leaky Widget',
      Component: LeakyWidget
    });

    expect(() => widgetApp.mount(null, { bus })).toThrow(TypeError);
    expect(() => widgetApp.unmount({})).toThrow(TypeError);

    act(() => {
      widgetApp.mount(containerEl, { bus, label: 'Initial Render' });
    });
    expect(containerEl).toHaveAttribute('data-micro-app', 'leaky-widget');
    expect(containerEl).toHaveAttribute('data-mounted', 'true');
    expect(containerEl.querySelector('[data-testid="leaky-widget"]')).toHaveTextContent(
      'Initial Render'
    );
    expect(bus.getListenerCount(EVENTS.NAVIGATE)).toBe(1);

    act(() => {
      widgetApp.mount(containerEl, { bus, label: 'Updated Props' });
    });
    expect(containerEl.querySelector('[data-testid="leaky-widget"]')).toHaveTextContent(
      'Updated Props'
    );
    expect(bus.getListenerCount(EVENTS.NAVIGATE)).toBe(1);

    act(() => {
      bus.publish(EVENTS.NAVIGATE, { route: '/orders' });
    });
    expect(receivedCount).toBe(1);

    let didUnmount = false;
    act(() => {
      didUnmount = widgetApp.unmount(containerEl);
    });
    expect(didUnmount).toBe(true);
    expect(containerEl).not.toHaveAttribute('data-micro-app');
    expect(containerEl).not.toHaveAttribute('data-mounted');
    expect(containerEl.innerHTML).toBe('');
    expect(bus.getListenerCount(EVENTS.NAVIGATE)).toBe(0);

    act(() => {
      bus.publish(EVENTS.NAVIGATE, { route: '/catalog' });
    });
    expect(receivedCount).toBe(1);
  });

  test('validates micro-app contracts in createAppRegistry', () => {
    expect(() => assertValidMicroApp(null)).toThrow(TypeError);
    expect(() => assertValidMicroApp({ id: 'bad', mount: () => {} })).toThrow(TypeError);

    const validApp = createMicroApp({
      id: 'sample',
      Component: () => <span>Sample</span>
    });

    const registry = createAppRegistry([validApp]);
    expect(registry.has('sample')).toBe(true);
    expect(registry.get('sample')).toBe(validApp);
    expect(registry.list()).toEqual(['sample']);
    expect(registry.get('missing')).toBeNull();
  });
});
