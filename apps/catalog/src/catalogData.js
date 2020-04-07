export const CATALOG_CATEGORIES = Object.freeze([
  'all',
  'peripherals',
  'displays',
  'connectivity',
  'audio'
]);

export const CATALOG_PRODUCTS = Object.freeze([
  Object.freeze({
    id: 'kbd-split',
    name: 'Mechanical Split Keyboard',
    category: 'peripherals',
    priceCents: 14500,
    summary: 'Hot-swappable tactile switches with programmable layers'
  }),
  Object.freeze({
    id: 'mon-27-ips',
    name: '27-inch IPS Reference Display',
    category: 'displays',
    priceCents: 39000,
    summary: '2560x1440 calibrated sRGB panel with USB-C power delivery'
  }),
  Object.freeze({
    id: 'dock-tb3',
    name: 'Thunderbolt 3 Workstation Dock',
    category: 'connectivity',
    priceCents: 18000,
    summary: 'Dual 4K output, Gigabit Ethernet, and 85W host charging'
  }),
  Object.freeze({
    id: 'mic-cardioid',
    name: 'USB Cardioid Condenser Mic',
    category: 'audio',
    priceCents: 12000,
    summary: 'Zero-latency headphone monitoring and hardware mute switch'
  })
]);
