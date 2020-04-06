export const EVENTS = Object.freeze({
  NAVIGATE: 'microapp:navigate',
  CART_UPDATED: 'microapp:cart:updated',
  NOTIFICATIONS_UPDATED: 'microapp:notifications:updated',
  AUTH_CHANGED: 'microapp:auth:changed',
  APP_ERROR: 'microapp:error'
});

const DEFAULT_STATE = {
  route: '/catalog',
  cart: {
    items: [],
    itemCount: 0,
    totalCents: 0
  },
  notifications: {
    unreadCount: 0,
    lastMessage: ''
  },
  auth: {
    authenticated: true,
    user: {
      id: 'usr-101',
      name: 'Alex Morgan',
      role: 'member'
    }
  }
};

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function cloneValue(value) {
  if (Array.isArray(value)) {
    return value.map(cloneValue);
  }
  if (isPlainObject(value)) {
    const copy = {};
    Object.keys(value).forEach((key) => {
      copy[key] = cloneValue(value[key]);
    });
    return copy;
  }
  return value;
}

export function formatCents(cents) {
  if (!Number.isInteger(cents)) {
    throw new TypeError('Amount must be an integer value in cents');
  }
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const remainder = String(abs % 100).padStart(2, '0');
  return `${sign}$${dollars}.${remainder}`;
}

export function buildCartPayload(rawItems) {
  if (!Array.isArray(rawItems)) {
    throw new TypeError('Cart items must be an array');
  }
  const normalized = [];
  let itemCount = 0;
  let totalCents = 0;

  rawItems.forEach((item) => {
    if (!isPlainObject(item) || !isNonEmptyString(item.id) || !isNonEmptyString(item.name)) {
      throw new TypeError('Each cart item requires non-empty string id and name');
    }
    if (!Number.isInteger(item.priceCents) || item.priceCents < 0) {
      throw new RangeError('Cart item priceCents must be a non-negative integer');
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new RangeError('Cart item quantity must be a positive integer');
    }
    normalized.push({
      id: item.id.trim(),
      name: item.name.trim(),
      priceCents: item.priceCents,
      quantity: item.quantity
    });
    itemCount += item.quantity;
    totalCents += item.priceCents * item.quantity;
  });

  return {
    items: normalized,
    itemCount,
    totalCents
  };
}

function validateNavigate(payload) {
  if (!isPlainObject(payload) || !isNonEmptyString(payload.route)) {
    throw new TypeError('Navigate payload requires a non-empty route string');
  }
  const route = payload.route.trim();
  if (!route.startsWith('/') || route.startsWith('//') || !/^\/[a-zA-Z0-9/_-]*$/.test(route)) {
    throw new TypeError(`Invalid navigation route "${payload.route}"`);
  }
  if (payload.params !== undefined && !isPlainObject(payload.params)) {
    throw new TypeError('Navigate params must be a plain object when provided');
  }
  return {
    route,
    params: payload.params ? cloneValue(payload.params) : {}
  };
}

function validateCart(payload) {
  if (!isPlainObject(payload)) {
    throw new TypeError('Cart payload must be an object');
  }
  const expected = buildCartPayload(payload.items);
  if (!Number.isInteger(payload.itemCount) || payload.itemCount !== expected.itemCount) {
    throw new RangeError('Cart itemCount does not match sum of item quantities');
  }
  if (!Number.isInteger(payload.totalCents) || payload.totalCents !== expected.totalCents) {
    throw new RangeError('Cart totalCents does not match sum of line totals');
  }
  return expected;
}

function validateNotifications(payload) {
  if (!isPlainObject(payload) || !Number.isInteger(payload.unreadCount) || payload.unreadCount < 0) {
    throw new RangeError('Notifications payload requires a non-negative integer unreadCount');
  }
  if (payload.lastMessage !== undefined && typeof payload.lastMessage !== 'string') {
    throw new TypeError('Notifications lastMessage must be a string when provided');
  }
  return {
    unreadCount: payload.unreadCount,
    lastMessage: payload.lastMessage ? payload.lastMessage.trim() : ''
  };
}

function validateAuth(payload) {
  if (!isPlainObject(payload) || typeof payload.authenticated !== 'boolean') {
    throw new TypeError('Auth payload requires a boolean authenticated flag');
  }
  if (payload.authenticated) {
    if (
      !isPlainObject(payload.user) ||
      !isNonEmptyString(payload.user.id) ||
      !isNonEmptyString(payload.user.name) ||
      !isNonEmptyString(payload.user.role)
    ) {
      throw new TypeError('Authenticated payload requires user with id, name, and role');
    }
    return {
      authenticated: true,
      user: {
        id: payload.user.id.trim(),
        name: payload.user.name.trim(),
        role: payload.user.role.trim()
      }
    };
  }
  if (payload.user !== null) {
    throw new TypeError('Unauthenticated payload requires user to be null');
  }
  return {
    authenticated: false,
    user: null
  };
}

function validateAppError(payload) {
  if (!isPlainObject(payload) || !isNonEmptyString(payload.appId) || !isNonEmptyString(payload.message)) {
    throw new TypeError('Error payload requires non-empty appId and message strings');
  }
  if (payload.route !== undefined && typeof payload.route !== 'string') {
    throw new TypeError('Error payload route must be a string when provided');
  }
  return {
    appId: payload.appId.trim(),
    message: payload.message.trim(),
    route: payload.route ? payload.route.trim() : ''
  };
}

const VALIDATORS = {
  [EVENTS.NAVIGATE]: validateNavigate,
  [EVENTS.CART_UPDATED]: validateCart,
  [EVENTS.NOTIFICATIONS_UPDATED]: validateNotifications,
  [EVENTS.AUTH_CHANGED]: validateAuth,
  [EVENTS.APP_ERROR]: validateAppError
};

function buildCustomEvent(target, topic, detail) {
  const view =
    (target && target.CustomEvent && target) ||
    (target && target.ownerDocument && target.ownerDocument.defaultView) ||
    (typeof window !== 'undefined' ? window : null);
  const Ctor = (view && view.CustomEvent) || (typeof CustomEvent === 'function' ? CustomEvent : null);

  if (typeof Ctor === 'function') {
    return new Ctor(topic, {
      detail,
      bubbles: false,
      cancelable: false
    });
  }

  const doc = (target && target.ownerDocument) || (typeof document !== 'undefined' ? document : null);
  if (doc && typeof doc.createEvent === 'function') {
    const evt = doc.createEvent('CustomEvent');
    evt.initCustomEvent(topic, false, false, detail);
    return evt;
  }

  throw new Error('CustomEvent constructor is unavailable on target environment');
}

export function createEventBus(target, initialOverrides = {}) {
  const eventTarget = target || (typeof window !== 'undefined' ? window : null);
  if (
    !eventTarget ||
    typeof eventTarget.addEventListener !== 'function' ||
    typeof eventTarget.removeEventListener !== 'function' ||
    typeof eventTarget.dispatchEvent !== 'function'
  ) {
    throw new TypeError('Event bus requires a valid DOM EventTarget');
  }

  const state = {
    route: initialOverrides.route ? validateNavigate({ route: initialOverrides.route }).route : DEFAULT_STATE.route,
    cart: initialOverrides.cart ? validateCart(initialOverrides.cart) : cloneValue(DEFAULT_STATE.cart),
    notifications: initialOverrides.notifications
      ? validateNotifications(initialOverrides.notifications)
      : cloneValue(DEFAULT_STATE.notifications),
    auth: initialOverrides.auth ? validateAuth(initialOverrides.auth) : cloneValue(DEFAULT_STATE.auth)
  };

  const activeListeners = new Set();

  function assertKnownTopic(topic) {
    if (!Object.prototype.hasOwnProperty.call(VALIDATORS, topic)) {
      throw new TypeError(`Unsupported micro-app event topic "${String(topic)}"`);
    }
  }

  function updateStateSnapshot(topic, validatedPayload) {
    if (topic === EVENTS.NAVIGATE) {
      state.route = validatedPayload.route;
    } else if (topic === EVENTS.CART_UPDATED) {
      state.cart = cloneValue(validatedPayload);
    } else if (topic === EVENTS.NOTIFICATIONS_UPDATED) {
      state.notifications = cloneValue(validatedPayload);
    } else if (topic === EVENTS.AUTH_CHANGED) {
      state.auth = cloneValue(validatedPayload);
    }
  }

  function getTopicSnapshot(topic) {
    if (topic === EVENTS.NAVIGATE) {
      return { route: state.route, params: {} };
    }
    if (topic === EVENTS.CART_UPDATED) {
      return cloneValue(state.cart);
    }
    if (topic === EVENTS.NOTIFICATIONS_UPDATED) {
      return cloneValue(state.notifications);
    }
    if (topic === EVENTS.AUTH_CHANGED) {
      return cloneValue(state.auth);
    }
    return null;
  }

  function publish(topic, payload, meta = {}) {
    assertKnownTopic(topic);
    const validated = VALIDATORS[topic](payload);
    updateStateSnapshot(topic, validated);

    const envelope = Object.freeze({
      topic,
      payload: cloneValue(validated),
      source: isNonEmptyString(meta.source) ? meta.source.trim() : 'host',
      timestamp: Date.now()
    });

    const customEvent = buildCustomEvent(eventTarget, topic, envelope);
    eventTarget.dispatchEvent(customEvent);
    return envelope;
  }

  function subscribe(topic, handler, options = {}) {
    assertKnownTopic(topic);
    if (typeof handler !== 'function') {
      throw new TypeError('Event subscriber must be a function');
    }

    const domListener = (event) => {
      if (event && event.detail && event.detail.topic === topic) {
        handler(cloneValue(event.detail.payload), event.detail);
      }
    };

    const record = {
      topic,
      domListener,
      scopeId: isNonEmptyString(options.scopeId) ? options.scopeId.trim() : 'root'
    };

    eventTarget.addEventListener(topic, domListener);
    activeListeners.add(record);

    if (options.replay === true) {
      const snapshot = getTopicSnapshot(topic);
      if (snapshot !== null) {
        handler(snapshot, {
          topic,
          payload: snapshot,
          source: 'snapshot',
          timestamp: Date.now()
        });
      }
    }

    let unsubscribed = false;
    return function unsubscribe() {
      if (unsubscribed) {
        return;
      }
      unsubscribed = true;
      eventTarget.removeEventListener(topic, domListener);
      activeListeners.delete(record);
    };
  }

  function getState() {
    return cloneValue(state);
  }

  function getListenerCount(topic) {
    if (topic === undefined) {
      return activeListeners.size;
    }
    assertKnownTopic(topic);
    let count = 0;
    activeListeners.forEach((record) => {
      if (record.topic === topic) {
        count += 1;
      }
    });
    return count;
  }

  function createScope(appId) {
    if (!isNonEmptyString(appId)) {
      throw new TypeError('Event bus scope requires a non-empty appId');
    }
    const normalizedId = appId.trim();
    const scopedSubscriptions = new Set();
    let disposed = false;

    function assertActive() {
      if (disposed) {
        throw new Error(`Event bus scope "${normalizedId}" has been disposed`);
      }
    }

    return {
      appId: normalizedId,
      publish(topic, payload) {
        assertActive();
        return publish(topic, payload, { source: normalizedId });
      },
      subscribe(topic, handler, options = {}) {
        assertActive();
        const rawUnsub = subscribe(topic, handler, {
          ...options,
          scopeId: normalizedId
        });
        let removed = false;
        const trackedUnsub = () => {
          if (removed) {
            return;
          }
          removed = true;
          scopedSubscriptions.delete(trackedUnsub);
          rawUnsub();
        };
        scopedSubscriptions.add(trackedUnsub);
        return trackedUnsub;
      },
      getState,
      getActiveCount() {
        return scopedSubscriptions.size;
      },
      dispose() {
        if (disposed) {
          return;
        }
        disposed = true;
        Array.from(scopedSubscriptions).forEach((unsub) => unsub());
        scopedSubscriptions.clear();
      }
    };
  }

  function destroy() {
    Array.from(activeListeners).forEach((record) => {
      eventTarget.removeEventListener(record.topic, record.domListener);
    });
    activeListeners.clear();
  }

  return {
    publish,
    subscribe,
    getState,
    getListenerCount,
    createScope,
    destroy
  };
}
