# React Micro-Apps Runtime Composition

Allows separate React 16.13 applications to be composed at runtime into a single browser shell sharing a common top navigation bar. Only the main content area is swapped out as the user navigates between the catalog and orders views. An event bus allows events to be raised and listened for between the applications, and an error boundary catches any errors thrown in a child application.

## Quick Start

```bash
cp .env.example .env
npm install
npm test
npm run build
npm start
```

## Scripts

| Script | Command |
| --- | --- |
| `npm run build` | `rollup -c rollup.config.js` |
| `npm start` | `npm run build && node scripts/serve.js` |
| `npm run serve` | `node scripts/serve.js` |
| `npm test` | `jest --runInBand` |

## Environment

```ini
PORT=3000
HOST=127.0.0.1
```

## License

MIT
