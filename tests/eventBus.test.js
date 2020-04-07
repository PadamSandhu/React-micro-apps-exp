import {
  EVENTS,
  buildCartPayload,
  createEventBus,
  formatCents
} from '../shared/eventBus';

describe('shared/eventBus', () => {
  let bus;

  beforeEach(() => {
    bus = createEventBus(window);
  });

  afterEach(() => {
    bus.destroy();
  });

  test('dispatches native CustomEvent payloads and updates immutable state snapshots', () => {
    const receivedDomEvents = [];
    const rawHandler = (event) => receivedDomEvents.push(event);
    window.addEventListener(EVENTS.CART_UPDATED, rawHandler);

    const subscriberEvents = [];
    bus.subscribe(EVENTS.CART_UPDATED, (payload, envelope) => {
      subscriberEvents.push({ payload, envelope });
    });

    const cartPayload = buildCartPayload([
      { id: 'kbd-split', name: 'Mechanical Split Keyboard', priceCents: 14500, quantity: 2 }
    ]);

    bus.publish(EVENTS.CART_UPDATED, cartPayload, { source: 'catalog' });
    window.removeEventListener(EVENTS.CART_UPDATED, rawHandler);

    expect(receivedDomEvents).toHaveLength(1);
    expect(receivedDomEvents[0] instanceof window.CustomEvent).toBe(true);
    expect(receivedDomEvents[0].detail.source).toBe('catalog');
    expect(subscriberEvents).toHaveLength(1);
    expect(subscriberEvents[0].payload).toEqual({
      items: [
        { id: 'kbd-split', name: 'Mechanical Split Keyboard', priceCents: 14500, quantity: 2 }
      ],
      itemCount: 2,
      totalCents: 29000
    });

    const snapshot = bus.getState();
    snapshot.cart.itemCount = 999;
    snapshot.cart.items.push({ id: 'mutated', name: 'Mutated', priceCents: 1, quantity: 1 });

    expect(bus.getState().cart.itemCount).toBe(2);
    expect(bus.getState().cart.items).toHaveLength(1);
  });

  test('supports replay on subscribe for late-mounting micro-apps', () => {
    bus.publish(EVENTS.NOTIFICATIONS_UPDATED, {
      unreadCount: 3,
      lastMessage: 'Order ORD-1042 submitted'
    });

    const replayed = [];
    bus.subscribe(
      EVENTS.NOTIFICATIONS_UPDATED,
      (payload, meta) => {
        replayed.push({ payload, source: meta.source });
      },
      { replay: true }
    );

    expect(replayed).toEqual([
      {
        payload: { unreadCount: 3, lastMessage: 'Order ORD-1042 submitted' },
        source: 'snapshot'
      }
    ]);
  });

  test('rejects unknown topics and malformed event payloads', () => {
    expect(() => bus.publish('microapp:unknown', {})).toThrow(TypeError);
    expect(() => bus.subscribe('microapp:unknown', () => {})).toThrow(TypeError);

    expect(() => bus.publish(EVENTS.NAVIGATE, { route: '' })).toThrow(TypeError);
    expect(() => bus.publish(EVENTS.NAVIGATE, { route: 'catalog' })).toThrow(TypeError);
    expect(() => bus.publish(EVENTS.NAVIGATE, { route: '//evil.example' })).toThrow(TypeError);
    expect(() => bus.publish(EVENTS.NAVIGATE, { route: '/catalog?bad=1' })).toThrow(TypeError);

    expect(() =>
      bus.publish(EVENTS.CART_UPDATED, {
        items: [{ id: 'a', name: 'Item', priceCents: 100, quantity: 1 }],
        itemCount: 5,
        totalCents: 100
      })
    ).toThrow(RangeError);

    expect(() =>
      bus.publish(EVENTS.CART_UPDATED, {
        items: [{ id: 'a', name: 'Item', priceCents: -10, quantity: 1 }],
        itemCount: 1,
        totalCents: -10
      })
    ).toThrow(RangeError);

    expect(() => bus.publish(EVENTS.NOTIFICATIONS_UPDATED, { unreadCount: -1 })).toThrow(
      RangeError
    );

    expect(() =>
      bus.publish(EVENTS.AUTH_CHANGED, { authenticated: true, user: null })
    ).toThrow(TypeError);
    expect(() =>
      bus.publish(EVENTS.AUTH_CHANGED, {
        authenticated: false,
        user: { id: '1', name: 'Alex', role: 'member' }
      })
    ).toThrow(TypeError);
  });

  test('tears down all scoped listeners cleanly on scope.dispose()', () => {
    const catalogScope = bus.createScope('catalog');
    const ordersScope = bus.createScope('orders');
    let catalogHits = 0;
    let ordersHits = 0;

    catalogScope.subscribe(EVENTS.AUTH_CHANGED, () => {
      catalogHits += 1;
    });
    catalogScope.subscribe(EVENTS.CART_UPDATED, () => {
      catalogHits += 1;
    });
    ordersScope.subscribe(EVENTS.AUTH_CHANGED, () => {
      ordersHits += 1;
    });

    expect(bus.getListenerCount()).toBe(3);
    expect(catalogScope.getActiveCount()).toBe(2);

    catalogScope.dispose();
    expect(bus.getListenerCount()).toBe(1);
    expect(catalogScope.getActiveCount()).toBe(0);

    bus.publish(EVENTS.AUTH_CHANGED, { authenticated: false, user: null });
    expect(catalogHits).toBe(0);
    expect(ordersHits).toBe(1);

    expect(() => catalogScope.publish(EVENTS.NAVIGATE, { route: '/orders' })).toThrow(Error);
    expect(() => catalogScope.subscribe(EVENTS.NAVIGATE, () => {})).toThrow(Error);
  });

  test('formats integer cents accurately', () => {
    expect(formatCents(0)).toBe('$0.00');
    expect(formatCents(14505)).toBe('$145.05');
    expect(formatCents(-250)).toBe('-$2.50');
    expect(() => formatCents(12.5)).toThrow(TypeError);
  });
});
