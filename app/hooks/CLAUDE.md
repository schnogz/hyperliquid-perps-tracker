# hooks/

Each hook lives in its own directory with a colocated `.spec.ts` test file.

## useOrderbook(coin, grouping)

Subscribes to the `l2Book` WS channel. Key non-obvious details:

- **rAF batching**: WS messages arrive faster than React can render. The hook stores the latest message in a ref and flushes to state once per `requestAnimationFrame`. This prevents render thrashing.
- **Grouping → WS params**: `groupingToWsParams()` translates UI grouping steps (1, 5, 10, 100, 1000) into `nSigFigs` / `mantissa` params the Hyperliquid WS expects. BTC uses 5 sig figs, ETH uses 4. Step 5 uses a special `mantissa` param; other steps reduce `nSigFigs`.
- **Coin change**: Resets data to `null` (shows skeleton loader) immediately on coin switch.
- **Cumulative totals**: `buildLevels()` computes running `total` and `totalUsd` for depth bar sizing.

## useTrades(coin)

Subscribes to the `trades` WS channel. Key details:

- **Buffer > display**: Maintains 200 trades internally but returns only 50. The larger buffer is needed for stable log-max calculation.
- **Log-scale bar normalization**: `barPct = log(1 + size) / logMax * 100`. Prevents whale trades from squashing all other bars to zero.
- **Coin reset**: Clears trades array on coin change.

## useMarketStats(coin, initialData?)

REST polling via React Query, not WebSocket. Refetches every 5s.

- `fetchMarketStats()` is exported separately (used in `page.tsx` for SSR prefetch).
- POSTs to `/info` endpoint, finds coin in universe array by index, extracts context.
- Computes derived fields: `dayChange`, `dayChangePct`, converts funding to percentage, scales OI to USD.

## usePriceDirection(price)

Returns `'up'` | `'down'` | `null`. Compares current price to previous via ref. Resets to `null` when price becomes `null` (coin switch).
