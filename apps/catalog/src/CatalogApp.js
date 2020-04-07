import React, { useEffect, useState } from 'react';
import { EVENTS, buildCartPayload, formatCents } from '../../../shared/eventBus';
import { CATALOG_CATEGORIES, CATALOG_PRODUCTS } from './catalogData';
import './catalog.css';

function itemsToQuantityMap(items) {
  const map = {};
  if (Array.isArray(items)) {
    items.forEach((item) => {
      map[item.id] = item.quantity;
    });
  }
  return map;
}

export function CatalogApp({ bus, products = CATALOG_PRODUCTS }) {
  if (!Array.isArray(products)) {
    throw new TypeError('Catalog products dataset must be an array');
  }

  const initialSnapshot = bus && typeof bus.getState === 'function' ? bus.getState() : null;

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [quantities, setQuantities] = useState(() =>
    itemsToQuantityMap(initialSnapshot ? initialSnapshot.cart.items : [])
  );
  const [auth, setAuth] = useState(() =>
    initialSnapshot
      ? initialSnapshot.auth
      : { authenticated: true, user: { id: 'usr-101', name: 'Alex Morgan', role: 'member' } }
  );

  useEffect(() => {
    if (!bus || typeof bus.subscribe !== 'function') {
      return undefined;
    }

    const unsubCart = bus.subscribe(EVENTS.CART_UPDATED, (cartPayload) => {
      setQuantities(itemsToQuantityMap(cartPayload.items));
    });

    const unsubAuth = bus.subscribe(EVENTS.AUTH_CHANGED, (authPayload) => {
      setAuth(authPayload);
    });

    return () => {
      unsubCart();
      unsubAuth();
    };
  }, [bus]);

  function handleQuantityChange(targetProduct, delta) {
    const current = quantities[targetProduct.id] || 0;
    const nextQty = Math.max(0, current + delta);
    const nextMap = {
      ...quantities,
      [targetProduct.id]: nextQty
    };

    const cartItems = [];
    products.forEach((product) => {
      const qty = nextMap[product.id] || 0;
      if (qty > 0) {
        cartItems.push({
          id: product.id,
          name: product.name,
          priceCents: product.priceCents,
          quantity: qty
        });
      }
    });

    const payload = buildCartPayload(cartItems);
    setQuantities(itemsToQuantityMap(payload.items));

    if (bus && typeof bus.publish === 'function') {
      bus.publish(EVENTS.CART_UPDATED, payload);
    }
  }

  function handleNavigateOrders() {
    if (bus && typeof bus.publish === 'function') {
      bus.publish(EVENTS.NAVIGATE, { route: '/orders' });
    }
  }

  const visibleProducts =
    selectedCategory === 'all'
      ? products
      : products.filter((product) => product.category === selectedCategory);

  return (
    <section
      className="mf-catalog"
      aria-labelledby="mf-catalog-heading"
      data-testid="catalog-app"
    >
      <div className="mf-catalog__toolbar">
        <div>
          <h1 id="mf-catalog-heading" className="mf-catalog__title">
            Equipment Catalog
          </h1>
          <p className="mf-catalog__auth" data-testid="catalog-auth-status">
            {auth.authenticated && auth.user
              ? `Ordering as ${auth.user.name} (${auth.user.role})`
              : 'Browsing as guest — sign in from the header to submit orders'}
          </p>
        </div>
        <button
          type="button"
          className="mf-catalog__orders-btn"
          data-testid="catalog-go-orders"
          onClick={handleNavigateOrders}
        >
          Review Order Draft
        </button>
      </div>

      <div className="mf-catalog__filters" role="group" aria-label="Filter by category">
        {CATALOG_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            className={`mf-catalog__filter-btn${
              selectedCategory === category ? ' mf-catalog__filter-btn--active' : ''
            }`}
            aria-pressed={selectedCategory === category}
            data-testid={`category-${category}`}
            onClick={() => setSelectedCategory(category)}
          >
            {category.charAt(0).toUpperCase() + category.slice(1)}
          </button>
        ))}
      </div>

      <ul className="mf-catalog__grid">
        {visibleProducts.map((product) => {
          const qty = quantities[product.id] || 0;
          return (
            <li
              key={product.id}
              className="mf-catalog__card"
              data-testid={`product-card-${product.id}`}
            >
              <div className="mf-catalog__card-head">
                <span className="mf-catalog__category">{product.category}</span>
                <span className="mf-catalog__price">{formatCents(product.priceCents)}</span>
              </div>
              <h2 className="mf-catalog__product-name">{product.name}</h2>
              <p className="mf-catalog__summary">{product.summary}</p>
              <div className="mf-catalog__actions">
                <button
                  type="button"
                  className="mf-catalog__step-btn"
                  data-testid={`dec-${product.id}`}
                  disabled={qty === 0}
                  aria-label={`Remove one ${product.name}`}
                  onClick={() => handleQuantityChange(product, -1)}
                >
                  -
                </button>
                <span className="mf-catalog__qty" data-testid={`qty-${product.id}`}>
                  {qty}
                </span>
                <button
                  type="button"
                  className="mf-catalog__add-btn"
                  data-testid={`add-${product.id}`}
                  aria-label={`Add one ${product.name}`}
                  onClick={() => handleQuantityChange(product, 1)}
                >
                  Add to draft
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
