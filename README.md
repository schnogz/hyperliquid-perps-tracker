# fullstack-takehome-project

A live orderbook and trades widget for BTC and ETH perpetuals, powered by [Hyperliquid](https://hyperliquid.xyz)'s WebSocket feed.

Built with Next.js 16, React 19, TypeScript 5.9, and Tailwind CSS.

## Live Demo

[https://master.d15q9mevb7dsa7.amplifyapp.com](https://master.d15q9mevb7dsa7.amplifyapp.com)

## Prerequisites

- Node.js >= 22.x.x

## Setup

```bash
npm install
npx lefthook install   # registers git hooks (lint, type-check, test)
```

## Development

```bash
npm run dev            # start dev server (http://localhost:3000)
```

## Scripts

| Command              | Description                          |
|----------------------|--------------------------------------|
| `npm run dev`        | Start dev server                     |
| `npm run build`      | Production build                     |
| `npm run start`      | Start production server              |
| `npm run lint`       | ESLint check                         |
| `npm run lint:fix`   | ESLint auto-fix                      |
| `npm run check:types`| TypeScript type check                |
| `npm run test`       | Run tests (Vitest)                   |
| `npm run clean`      | Remove `.next`, `out`, `coverage`    |

## Git Hooks (Lefthook)

| Hook        | What runs                                  |
|-------------|---------------------------------------------|
| pre-commit  | ESLint auto-fix on staged files, type check |
| commit-msg  | Conventional commit lint                    |
| pre-push    | Full test suite                             |

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (e.g. `feat:`, `fix:`, `chore:`).

## Architecture

### Data Flow

```
Hyperliquid WS API ──> WsConnection (singleton) ──> useOrderbook / useTrades ──> React components
Hyperliquid REST API ──> useMarketStats (React Query polling) ──> MarketHeader
```

### WebSocket Layer

`WsConnection` is a singleton that manages a single multiplexed WebSocket connection. Multiple hooks subscribe to different channels (L2Book, Trades) through the same socket. It handles automatic reconnection with exponential backoff and resubscribes all active channels on reconnect.

### Performance

- **rAF batching**: `useOrderbook` stores raw WS data in a ref and flushes to React state once per animation frame, preventing multiple renders from rapid WS updates.
- **Memoized rows**: Orderbook rows use `React.memo` with custom comparators to skip unnecessary re-renders.
- **Event delegation**: Orderbook has an on hover effect to calculate average price and total sizes based on the hovered price groups. Instead of attaching a callback to each row (N functions that change every render), a single `onMouseOver` handler on the container catches bubbled events and reads `data-index` from the target to identify the hovered row. This keeps `React.memo` effective since rows don't receive changing callback props.
- **CSS transitions**: Depth bar width changes are animated via CSS transitions, not JS.
- **Server-side prefetch**: The page is a server component that fetches BTC market stats at request time and passes them as `initialData` to React Query. The market header renders with real data on first paint. React Query then takes over with client-side interval polling.

### Project Structure

```
app/
  page.tsx                    # main page, owns URL-synced state.
  layout.tsx                  # root layout, providers.
  providers.tsx               # React Query provider.
  constants.ts                # shared constants and enums
  types.ts                    # shared TypeScript types
  components/
    MarketHeader.tsx           # price, 24h stats, funding rate
    TradingPairDropdown.tsx    # BTC/ETH selector
    orderbook/
      Orderbook.tsx            # tab container (orders/trades)
      Orders.tsx               # bid/ask price levels
      Row.tsx                  # memoized orderbook row
      SpreadRow.tsx            # spread display between bids/asks
      Trades.tsx               # recent trades list
      LoadingSkeleton.tsx      # placeholder while loading
  hooks/
    useOrderbook/              # L2Book WS subscription + processing
    useTrades/                 # Trades WS subscription + processing
    useMarketStats/            # REST polling for market data
    usePriceDirection/         # price movement direction tracking
  utils/
    formatting/                # number/time formatting helpers
    websocket/                 # WsConnection singleton class
```
