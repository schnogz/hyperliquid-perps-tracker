# utils/

## WsConnection (websocket/)

Singleton class — get it via `WsConnection.getInstance()`.

### Lifecycle
1. **Lazy connect**: WS opens on first `subscribe()` call, not on instantiation
2. **Multiplexing**: Single WS handles all subscriptions (multiple coins × multiple channels)
3. **Ref counting**: Each unique subscription key (channel + coin + nSigFigs + mantissa) tracks a `Set` of handlers. WS unsubscribe message sent only when last handler for a key is removed
4. **Auto-close**: WS closes when all subscriptions are removed
5. **Auto-reconnect**: Exponential backoff (1s → 2s → 4s → ... → 30s cap). All active subscriptions re-sent on reconnect

### Message Routing
Messages are routed by channel + coin. For L2Book, `coin` is on `data.coin`. For Trades, `coin` is on `data[0].coin` (trades arrive as arrays). Messages that don't match any active handler are silently dropped.

### subscribe() Return Value
Returns an unsubscribe function. Call it on cleanup (e.g., in `useEffect` return).

## Formatting (formatting/)

Pure functions, no state:

- `formatPrice(n)` — whole number with locale commas (`97234.5 → "97,235"`)
- `formatQty(n)` — 4 decimal places (`12.34567 → "12.3457"`)
- `formatUsd(n)` — whole number with locale commas
- `formatTradeTime(ms)` — `HH:MM:SS` 24-hour format
