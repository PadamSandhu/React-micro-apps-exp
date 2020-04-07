# React Micro-Apps Runtime Composition

![Rollup](https://img.shields.io/badge/bundler-Rollup-E53E3E?style=flat) ![React 16.13](https://img.shields.io/badge/React-16.13-38A169?style=flat)

This demonstrates mounting several React 16.13 apps independently within a common browser shell, and leaving the main navigation mounted. Only the current app's root element is unmounted and remounted when navigating between catalog and orders. A simple in-memory pub-sub bus is used to communicate events, for example adding to basket or changing number of orders, between apps.

![Micro-frontend host shell, lifecycle orchestrator, and event bus composition](docs/architecture.svg)

## Error isolation & local Rollup build

All apps are wrapped in a React `ErrorBoundary`, so an error rendering any app will only affect that app's pane. Copy `.env.example` to `.env` to set `HOST` and `PORT`, defaulting to `127.0.0.1` and `3000`. Then build and serve the apps, or run tests:

```bash
cp .env.example .env
npm install
npm test
npm start
```
