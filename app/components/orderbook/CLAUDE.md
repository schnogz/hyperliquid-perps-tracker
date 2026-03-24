# orderbook/

## Bid/Ask Layout

Asks are **reversed** — highest price at index 0, lowest (nearest spread) at the bottom. This means the visual layout is:

```
asks[0]  ← furthest from spread (highest price)
asks[1]
...
asks[n]  ← nearest spread (best ask)
── SpreadRow ──
bids[0]  ← nearest spread (best bid)
bids[1]
...
bids[n]  ← furthest from spread (lowest price)
```

The reversal happens in `processBook()` inside `useOrderbook`. Components receive already-reversed asks.

## Depth Bars

Bar width = `(level.total / maxTotal) * 100%`. Bids grow left-to-right, asks grow right-to-left. Colors are defined in `DEPTH_BAR_COLORS` constant (semi-transparent RGBA). The bar is an absolutely-positioned div behind the text content.

## Flash Animation

Triggered when a row's size changes by more than `FLASH_THRESHOLD` (50%). The Row component compares current vs previous size via a ref. On trigger, it removes and re-adds the `row-flash-bid` / `row-flash-ask` CSS class, forcing a `offsetWidth` reflow between to restart the animation.

## Hover Highlighting

On hover, all rows from the spread to the hovered row are highlighted (full opacity). Rows beyond the hovered one dim to `opacity: 0.6`. The hovered index is tracked in Orders via the event delegation pattern (see `../CLAUDE.md`). A hover summary panel slides up from the toolbar showing average price and cumulative size/USD for the highlighted range.

## SpreadRow

Displays the last trade price (colored by direction) and spread as a percentage. The price has a scale animation on change, throttled to `PRICE_TICK_COOLDOWN` (400ms) to prevent strobing during fast markets.
