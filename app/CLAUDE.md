# app/

## Data Flow

```
Hyperliquid WS → WsConnection singleton → useOrderbook / useTrades → Components
Hyperliquid REST → fetchMarketStats → React Query (useMarketStats) → Components
```

All real-time data flows through the single `WsConnection` instance. Market stats are the only REST-polled data (every 5s via React Query).

## SSR Prefetch

`page.tsx` is a server component with `dynamic = 'force-dynamic'`. It prefetches BTC market stats and passes them as `initialData` to Dashboard, so the header renders with data on first paint (no loading flash). Only BTC is prefetched — ETH shows a loading state on switch.

## URL State Sync

Dashboard syncs four values to query params: `coin`, `grouping`, `tab`, `unit`. Uses `window.history.replaceState()` (not Next.js router) to avoid re-renders. On mount, reads params to restore state. Guard `typeof window` for SSR safety.

## Types & Constants

- `types.ts` — WS message shapes (`WsLevel`, `WsBookData`, `WsTrade`) and processed app types (`OrderbookLevel`, `Trade`, `MarketStats`, `OrderbookData`)
- `constants.ts` — API URLs, display limits, animation thresholds, depth bar colors, enums (`Side`, `TradeSide`, `WsSide`, `Channel`, `Tab`), supported coins

## Provider

`providers.tsx` wraps the app in React Query's `QueryClientProvider`. The `QueryClient` is created once via `useState` initializer to avoid re-creation on re-render.
