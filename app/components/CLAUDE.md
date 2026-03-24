# components/

## Hierarchy

```
Dashboard (client, state owner)
├── TradingPairDropdown — coin selector, outside-click-to-close
├── MarketHeader — price, 24h change, mark, funding, volume, OI
└── Orderbook — tab container (Orders / Trades)
    ├── Orders — bid/ask grid with grouping & unit controls
    │   ├── Row (memoized) — single price level
    │   └── SpreadRow — last price + spread %
    ├── Trades — recent trades list
    └── LoadingSkeleton — pulsing placeholder
```

Dashboard owns all state (`coin`, `grouping`, `tab`, `unit`) and passes data down. No prop drilling beyond one level — hooks are called in Dashboard and results passed to direct children.

## Memoization

Row and TradeRow use `React.memo` with **custom comparators** that check exact field equality (price, size, total, count, maxTotal, isUsdc, isHighlighted, index). This is critical — the orderbook re-renders at WS frequency, so rows must bail out cheaply.

**Do not** pass inline callbacks or new object references as props to memoized rows. This is why event delegation exists.

## Event Delegation

Orders uses a single `onMouseOver`/`onFocus`/`onMouseLeave` on the bid/ask containers instead of per-row handlers. The handler reads `data-index` from the event target to identify which row is hovered. This avoids passing callback props that would break memo.

## CSS Animations (not JS)

- **Depth bars**: `width` transition (150ms ease-out) via `.depth-bar` class
- **Price tick**: scale animation (1.07→1, 400ms) on SpreadRow, throttled by `PRICE_TICK_COOLDOWN`
- **Row flash**: background-color fade (500ms) triggered when size changes >50%. Uses `offsetWidth` reflow trick to restart animation on consecutive triggers

## MarketHeader Responsive Overflow

Uses `ResizeObserver` + direct DOM mutation (not React state) to show/hide stats based on available width. This avoids re-render loops from measuring → state update → re-measure.
