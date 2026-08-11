# WebSocket Performance: How This App Works and Why

A study doc for the real-time layer of the orderbook widget — what's built, the problem each
piece solves, and the alternative strategies worth knowing (Web Workers, canvas, fine-grained
stores, protocol-level conflation).

---

## 1. The core problem

Everything in this app's real-time layer exists to solve one mismatch:

```
Hyperliquid pushes a new book snapshot whenever the book changes.
The screen can only show you 60 of them per second.
React can comfortably reconcile maybe a few hundred nodes in the ~16ms you get per frame.
```

Three different clocks: **the market's clock** (unbounded, bursty), **the display's clock**
(fixed, 60/120Hz), and **React's clock** (however long a render takes). A naive
`onmessage → setState` wires the market's clock directly to React's, which means:

- Renders you never see. Two messages in one frame = two full render passes, one of which
  paints nothing the user perceives.
- Unbounded work under load. Volatility spikes are exactly when message rate goes up *and*
  when you most want the UI to stay responsive.
- Input starvation. The main thread is a single queue — parsing and rendering book updates
  compete with click handlers, hover, and scroll.

The architecture is a series of **rate-matching and work-elimination stages** between the socket
and the pixels.

---

## 2. The pipeline

```
   Hyperliquid WS
        │
        │  ① one socket, multiplexed, ref-counted        app/utils/websocket/index.ts
        │  ② server-side price aggregation (nSigFigs)    groupingToWsParams()
        ▼
   WsConnection (singleton)
        │
        │  ③ route by channel + coin                     routeMessage()
        ▼
   useOrderbook ──── ④ rAF coalescing (ref + 1 frame)   ⑤ bounded work (50 levels)
   useTrades    ──── ⑥ bounded ring buffer (200/50)     ⑦ precompute strings + totals
        │
        ▼
   Dashboard (single state owner)
        │
        ▼
   Orders / Trades
        │  ⑧ React.memo w/ field-wise comparators        Row.tsx:82
        │  ⑨ event delegation (no callback props)        Orders.tsx:31
        ▼
   DOM ──── ⑩ CSS transitions & keyframes, not JS        styles/global.css
```

---

## 3. Layer by layer

### ① One multiplexed socket, ref-counted — `app/utils/websocket/index.ts`

`WsConnection` is a singleton. Hooks call `WsConnection.getInstance().subscribe(...)` and get
back an unsubscribe function.

**How it works.** Each subscription is keyed by its full parameter set —
`l2Book:BTC:5:5` — and stores a `Set` of handlers (`index.ts:73`). Two components asking for the
same data share one wire subscription and one `Set`; the second one just adds a handler. The WS
`unsubscribe` frame is only sent when the last handler for a key is removed, and the socket
itself closes when the last subscription goes away (`index.ts:87-97`).

**Why.** The alternative — a socket per hook — costs you:

- A TCP + TLS handshake per subscription (hundreds of ms of dead time before first byte).
- Duplicate payloads on the wire when two components want the same feed.
- Browser per-host connection limits, and N separate reconnect storms during an outage.
- In React StrictMode (dev) and on every remount, a connect/disconnect churn cycle.

**Lazy connect** (`ensureConnected()`, `index.ts:99`) means the socket opens on first subscribe,
not on module import — so no connection is held for a page that never mounts the book.

**Reconnect** uses exponential backoff capped at 30s (`index.ts:176`) and **re-sends every active
subscription on `onopen`** (`index.ts:110-115`). The backoff matters for a reason that isn't about
your client: if an exchange has a blip and every client retries at a fixed 1s interval, they
collectively DDoS the recovery. Backoff spreads the herd. Re-subscribing on open matters because
WS subscription state lives on the *server* — a new socket is a blank slate.

### ② Server-side aggregation — the biggest lever, and the least visible

`groupingToWsParams()` (`useOrderbook.ts:10`) translates the UI's grouping buttons (1, 5, 10, 100,
1000) into Hyperliquid's `nSigFigs` / `mantissa` params.

**This is the highest-leverage optimization in the app and it isn't code that runs on the client
at all.** The grouping control *could* have been implemented client-side: receive full-resolution
levels, bucket them by price, sum the sizes. Instead the bucketing is pushed to the exchange. The
consequence:

- Bandwidth saved before it hits the wire — the client never downloads levels it would discard.
- Zero client CPU for bucketing, on every single message, forever.
- No garbage generated for intermediate buckets.

**The general principle: the cheapest work is work that never crosses the network.** Whenever a
feed offers server-side filtering, aggregation, or throttling parameters, that's almost always a
better deal than doing the same thing client-side.

### ③ Routing by channel + coin — `routeMessage()`, `index.ts:149`

Messages carry a `channel`, and the coin is dug out of either `data.coin` (l2Book, an object) or
`data[0].coin` (trades, an array). Handlers whose subscription doesn't match are skipped.

**Why.** Without this, every handler runs on every message and each one re-checks whether the
message is for it. With 2 channels × 2 coins that's a small win — but it keeps the *hook* code
honest (handlers stay narrow) and it scales linearly instead of quadratically if you add pairs.

> Note the hooks still re-check `typed.channel` and `coin` themselves
> (`useOrderbook.ts:95`). That's deliberate belt-and-suspenders: it's the guard against a
> **stale message arriving after a coin switch**, which is a correctness issue, not a perf one.

### ④ requestAnimationFrame coalescing — the centerpiece

```ts
// useOrderbook.ts:99-102
latestRef.current = typed.data;
if (!rafRef.current) {
  rafRef.current = requestAnimationFrame(flush);
}
```

**How it works.** Every message writes to a ref — free, no render. The *first* message in a frame
schedules an rAF. Subsequent messages in that same frame overwrite the ref and schedule nothing
(the `if (!rafRef.current)` guard). When the frame boundary arrives, `flush` runs `processBook`
on whatever the latest data is and calls `setState` **once**.

**The problem it solves.** React 18+ automatic batching does *not* save you here. Batching
collapses multiple `setState` calls **within one event/microtask**. Ten WS messages arrive as ten
separate macrotasks, so you get ten renders. rAF coalescing is what collapses work *across*
events, and it aligns the render with the moment the browser is about to paint anyway.

The effect is a hard ceiling: **renders per second can never exceed the display refresh rate**,
regardless of how fast the market moves. Message rate becomes decoupled from render rate.
Volatility no longer translates into render pressure.

**The invariant that makes it safe.** This is the part worth internalizing:

> `l2Book` messages are **full snapshots**, not deltas. `processBook` rebuilds bids and asks from
> scratch (`useOrderbook.ts:51-63`) — it never reads previous state.

Because each message fully describes the world, **last-write-wins is lossless**. Dropping the
intermediate messages costs you nothing except intermediate frames the user couldn't have
perceived. If the feed sent deltas, this exact code would silently corrupt the book — you'd apply
message 10 to a state that never had messages 5–9 applied. Any coalescing scheme must be matched
to the semantics of the data.

**A nice emergent property:** browsers pause rAF in hidden tabs. So when the user switches away,
`flush` stops running, messages just overwrite `latestRef`, and the app degrades to "parse and
drop" — no renders at all — with no visibility-detection code. On return, the first frame shows
current state.

### ⑤/⑥ Bounded work and bounded memory

Both hooks refuse to do unbounded work regardless of what the server sends.

- `buildLevels` loops `Math.min(raw.length, MAX_BOOK_ROWS)` — 50 (`useOrderbook.ts:31`). A
  deeper payload can't turn into a longer frame.
- `useTrades` keeps a 200-trade buffer, renders 50 (`constants.ts:30-34`), and `.slice()`s on
  every merge (`useTrades.ts:53`). Memory is flat over a session that runs for hours.

**Why the trades buffer is bigger than the display.** The depth bars are normalized against a
running max of `log(1 + size)`. A buffer larger than the display window means the max doesn't
jump around as trades scroll off, so bar widths stay visually stable. That's the stated
trade-off in `constants.ts:32-34`: bigger buffer = more stable bars, more memory.

**Why trades are *not* rAF-coalesced.** Trades are **events**, not snapshots — every one is a
distinct fact and dropping one loses history. Last-write-wins would be wrong. Instead the bound
is on retained data and rendered rows. Same goal (bounded work), different mechanism, because the
data semantics are different. **Snapshot → coalesce. Event → buffer.**

### ⑦ Precompute once per message, not once per render

`buildLevels` and the trades handler produce objects that already contain their display strings
and derived numbers: `priceStr`, `sizeStr`, `timeStr`, `sizeUsd`, `totalUsd`, `total`, `barPct`.

**Why.** These would otherwise be recomputed in every render of every row. The work moves from
`O(rows × renders)` to `O(rows × messages)` — and after rAF coalescing, messages that reach this
stage are already capped at one per frame.

Two more things happen at this stage for the same reason:

- **Cumulative totals in a single pass.** Each level reads `levels[i-1].total` rather than summing
  all preceding levels — `O(n)` instead of `O(n²)` (`useOrderbook.ts:42-44`).
- **`asks.reverse()` once in the hook** rather than per render in the component
  (`useOrderbook.ts:62`). The comment there says exactly this.
- **Running log-max for trades** (`useTrades.ts:35-37`) — maintained incrementally instead of
  rescanning 200 trades per message.

### ⑧ `React.memo` with field-wise comparators — `Row.tsx:82`

```ts
export const Row = memo(RowInner, (prev, next) =>
  prev.level.price === next.level.price
  && prev.level.size === next.level.size
  && prev.level.total === next.level.total
  ...);
```

**The problem.** `processBook` builds a brand-new array of brand-new objects every frame. Every
`level` prop therefore fails referential equality — default `React.memo` (which is `Object.is` on
each prop) would bail out **zero** times and re-render all 100 rows every frame.

**The fix.** Compare the *fields* instead of the reference. In a real book, only a handful of
levels change per tick; the rest are byte-identical. The comparator turns 100 renders per frame
into a handful of renders plus 100 cheap scalar comparisons.

**Why the React Compiler wouldn't replace this.** Auto-memoization works on referential
stability — it can memoize the *creation* of props, but it can't know that two structurally
different objects are semantically equal. Field-wise comparison of freshly-allocated objects is
exactly the case that has to be hand-written.

**`key={level.price}`** (`Orders.tsx:190`) is part of the same story: keying by price gives each
level a stable identity across frames, so React updates existing DOM nodes as sizes change
instead of unmounting and remounting rows when the book shifts.

### ⑨ Event delegation — `Orders.tsx:31-43`

Hovering a row highlights everything between it and the spread, and shows a cumulative summary.
The obvious implementation passes `onMouseEnter={() => setHover(i)}` to each `Row`.

**That would silently destroy ⑧.** An inline arrow is a new function identity on every render, so
the memo comparator fails on every row, every frame. The most expensive bug in a React real-time
UI is usually a prop that defeats the memoization you already wrote.

Instead: one `onMouseOver`/`onFocus`/`onMouseLeave` on each container, reading `data-index` off
the bubbled event target. Rows receive only primitives. Memo stays intact.

**The rule this teaches:** *never pass a freshly-allocated value (function, object, array) to a
memoized child in a hot path.* Delegation, `data-` attributes, and context are the escape hatches.

### ⑩ CSS for animation, never JS

| Effect | Mechanism | Where |
|---|---|---|
| Depth bar resize | `transition: width 150ms` | `global.css:12` |
| Row flash on >50% size change | `@keyframes`, class toggle | `Row.tsx:50-53` |
| Price tick scale | `@keyframes`, class toggle | `SpreadRow.tsx:34-37` |

**Why.** A JS animation means a rAF callback per animating element per frame — 100 rows animating
is 100 callbacks and 100 style writes per frame on the main thread. CSS animations are driven by
the browser's own animation timeline, and (for compositor-friendly properties) can run without
touching the main thread at all.

Two supporting details:

- **The reflow trick.** `el.classList.remove(...)`, `void el.offsetWidth`, `el.classList.add(...)`
  (`Row.tsx:51-53`). Re-adding a class that's already present is a no-op — the animation won't
  restart. Reading `offsetWidth` forces a synchronous style/layout flush so the browser observes
  the removal as a distinct state. This is a *deliberate* forced reflow, which is normally the
  thing you avoid; it's acceptable here only because it's gated.
- **Both animations are gated.** Flash requires a >50% size change (`FLASH_THRESHOLD`), and the
  price tick is throttled to one per 400ms (`PRICE_TICK_COOLDOWN`). This is both a perf gate
  (most updates trigger no reflow) and a UX gate — an orderbook where everything flashes
  constantly reads as noise, and a price that scales on every tick strobes.

### Supporting: direct DOM mutation in `MarketHeader` — `MarketHeader.tsx:32-79`

The header hides stats that don't fit. The implementation measures with `ResizeObserver` and sets
`style.display` directly instead of going through state.

**Why.** Measure → `setState` → render → layout changes → `ResizeObserver` fires → measure is a
feedback loop. At best it's two renders per resize; at worst it oscillates and the browser logs
*"ResizeObserver loop completed with undelivered notifications."* When the output of a measurement
is a purely visual property that React doesn't otherwise own, mutating the DOM directly is the
correct call. Keep this pattern in mind — §5 proposes extending it to the book itself.

---

## 4. Honest accounting: what's *not* optimized

Useful to know, both for future work and because "what would you do next" is the natural follow-up
to any of this.

1. **`toLocaleString` is not cached.** `formatPrice`/`formatUsd` (`utils/formatting/index.ts:4,16`)
   call `Number.prototype.toLocaleString`, which constructs an `Intl.NumberFormat` internally on
   every call. `buildLevels` calls it 100× per processed message. Hoisting a module-level
   `const priceFmt = new Intl.NumberFormat('en-US', {...})` and calling `priceFmt.format(n)` is a
   well-known order-of-magnitude improvement and is a ~5-line change. Same for
   `formatTradeTime`'s `toLocaleTimeString` (`:23`), which also allocates a `Date` per trade.
2. **Some formatting still happens in render.** `Row.tsx:73,76` calls `formatUsd`/`formatQty`
   during render rather than reading a precomputed string. It's guarded by memo so it only runs
   for rows that actually changed — but the USDC-unit toggle flips `isUsdc` on all 100 rows at
   once, and that path formats 200 values synchronously.
3. **Every WS update re-renders the whole tree.** `Dashboard` owns all state, so a trade updating
   `lastPrice` re-renders `Dashboard → Orderbook → Orders`, and all 100 `Row` comparators run even
   though no book data changed. The comparators make each one cheap, but it's ~100 function calls
   per trade that a fine-grained store would make zero (§5.4).
4. **`transition: width` is layout-triggering.** `width` is not a compositor-only property; each
   frame of the depth bar transition invalidates layout and paint for that row. `transform:
   scaleX()` gets the same visual result on the compositor (§5.6).
5. **Trades still `setState` in hidden tabs.** `useOrderbook` gets visibility-pausing for free via
   rAF; `useTrades` has no such gate and will keep rendering in a background tab.
6. **`logMaxRef` never decays** (`useTrades.ts:35`). It's a monotonic running max, not the max of
   the current buffer — one whale trade permanently compresses every subsequent bar for the
   session. Correct fix is a windowed max; it's a UX bug more than a perf one, and the current
   form is what makes it `O(1)`.

---

## 5. Other strategies

Roughly ordered by how much they change the architecture.

### 5.1 Web Workers — move the whole ingest pipeline off the main thread

The single biggest structural change available. Today, `JSON.parse` and `processBook` run on the
same thread that handles clicks, hover, layout, and paint. Under a burst, book processing and
input handling are in the same queue.

**`WebSocket` is available inside Workers.** So the socket, the parse, and the normalization can
all live off the main thread. The main thread's only job becomes: receive a processed book, render
it.

```
main thread                          worker
─────────────                        ──────────────────────────
                                     new WebSocket(HYPERLIQUID_WS_URL)
                                     onmessage → JSON.parse
                                              → buildLevels + cumulative totals
                                              → format strings
                                              → coalesce to ~60Hz
postMessage ◄──────────────────────  postMessage(processedBook)
setState / imperative paint
```

**The trap that makes naive Worker offloading useless.** `postMessage` serializes its payload via
the structured clone algorithm. If you parse in the worker and post back an array of 100 objects
with 8 fields each, **the clone can cost as much as the parse you just saved** — you've added a
thread hop for nothing. The two ways out:

- **Do more work in the worker.** Parse, normalize, compute totals, format strings, *and* diff
  against the previous book — then post only what changed. Now the payload is a handful of rows,
  not 100.
- **Transfer instead of clone.** Encode the processed book as a `Float64Array` (price, size, total,
  totalUsd × 100 levels = one flat buffer) and pass it in the transfer list. Transfer is
  zero-copy — ownership moves, nothing is serialized. The main thread reads from a typed array.
  Strings are the awkward part; either format on the main thread for the rows that changed, or
  keep a parallel string channel.
- **`SharedArrayBuffer` + `Atomics`** removes `postMessage` entirely: the worker writes into a
  double-buffered SAB, bumps a sequence number atomically, and the main thread reads the current
  buffer in its rAF. Requires cross-origin isolation (`COOP`/`COEP` headers), which is a real
  deployment constraint worth checking before designing around it.

**Cost/benefit.** You pay: a thread hop (sub-millisecond, but non-zero), harder debugging, no DOM
access in the worker, and bundler setup (Next.js/Turbopack supports
`new Worker(new URL('./ws.worker.ts', import.meta.url))`). You get: the main thread stays free for
interaction no matter what the market does. For a book of this size the current design is already
comfortably within frame budget — **the worker becomes clearly correct when you add a chart, more
pairs, or a full trades tape**, i.e. when the main thread has other work to protect.

### 5.2 `SharedWorker` — one socket across browser tabs

A `SharedWorker` is shared across all same-origin tabs. Traders keep many tabs open; today that's
N sockets, N parses, N of everything. A `SharedWorker` holding the connection means one socket and
one parse total, fanned out to tabs over `MessagePort`.

The `WsConnection` ref-counting model maps onto this almost directly — the same key-and-handler-set
logic, with ports instead of callbacks. Check your browser support matrix (Chrome and Firefox have
long support; Safari removed it and restored it in 16.4). The common fallback is a
`BroadcastChannel` + leader-election scheme: one tab owns the socket and rebroadcasts, with an
election when the leader closes. More moving parts, broader support.

### 5.3 Canvas / OffscreenCanvas — leave the DOM behind

100 rows × ~5 elements each is 500+ DOM nodes, each subject to style recalculation on change.
Canvas replaces reconciliation + style + layout with a single imperative draw pass. This is what
professional trading terminals and charting libraries do.

`OffscreenCanvas` goes further: transfer the canvas to a worker and the *rendering* happens
off-main-thread too. Combined with §5.1, the main thread does essentially nothing.

**What you give up is significant:** text selection, native accessibility (you must maintain a
parallel ARIA-annotated DOM or an offscreen live region), hit-testing for hover (hand-rolled
coordinate math instead of `data-index`), CSS animations (reimplemented as interpolation in your
draw loop), and crisp text requires manual devicePixelRatio handling.

**When it's worth it:** hundreds of rows, or an update rate where DOM style recalc shows up as the
dominant cost in a profile. At 50 rows/side with memoized bailouts, it is not worth it here. Know
it as the answer to "what if this needed to render 1,000 levels at 144Hz."

### 5.4 Fine-grained subscriptions — `useSyncExternalStore` / atomic stores

Fixes finding #3. Today, data flows `Dashboard → Orderbook → Orders → Row`, so any update
re-renders the whole path. Instead, let each `Row` subscribe to *its own price level* directly:

```ts
// Row subscribes to just its slice of an external store
const level = useSyncExternalStore(
  cb => store.subscribeLevel(price, cb),
  () => store.getLevel(price),
);
```

Now a book update re-renders only the rows whose level actually changed — no parent render, no 100
comparator calls, no prop diffing. `useSyncExternalStore` is React's built-in primitive for exactly
this (it also handles tearing correctly under concurrent rendering). Zustand with selectors, Jotai
atoms, or Valtio give you the same granularity with more ergonomics.

**The trade-off:** update granularity stops being tied to component tree shape, which is the win —
but you now have subscription bookkeeping per row, and store-shape bugs replace prop-drilling bugs.
For a 100-row book, memo already gets you most of the benefit; this shines at higher row counts
where "100 cheap comparators" becomes "10,000 cheap comparators."

### 5.5 Imperative updates — keep React for structure, not for the hot path

The pragmatic middle ground, and often the best effort-to-payoff ratio. Render the row skeleton
with React once, then update it per frame by mutating refs:

```ts
priceEl.current.textContent = level.priceStr;
barEl.current.style.transform = `scaleX(${level.total / maxTotal})`;
```

This skips reconciliation, prop diffing, and the render pass entirely — you write directly to the
nodes you know changed. `MarketHeader` already uses this pattern (`MarketHeader.tsx:41-74`); the
extension is to drive the book the same way from the rAF flush.

The cost is that a slice of your UI is no longer declarative, so React DevTools shows stale props
and the update path has to be maintained by hand. Confine it to a single well-commented component.

### 5.6 CSS-level wins

- **`transform: scaleX()` instead of `width`** for depth bars. `width` triggers layout + paint each
  frame; `transform` is compositor-only. Set the bar to `width: 100%; transform-origin: right;
  transform: scaleX(pct)` and transition the transform. Directly addresses finding #4, and it's a
  small change.
- **`contain: layout style paint`** on rows tells the browser a row's internals can't affect
  anything outside it, so style recalc and layout are scoped to that subtree instead of walking the
  whole document.
- **`content-visibility: auto`** skips rendering work for offscreen elements entirely — free
  virtualization for the trades tape if it ever scrolls.
- **`will-change: transform`** on animating bars promotes them to their own layer. Use sparingly:
  every promoted layer costs GPU memory, and over-promoting is a classic own-goal.

### 5.7 Protocol-level strategies

The most effective optimizations happen before the data reaches the browser.

- **Deltas instead of snapshots.** Many venues (Binance, Coinbase) send an initial snapshot then
  incremental diffs. Far less bandwidth and parse. The cost is real complexity: you maintain local
  book state, track sequence numbers, detect gaps, and resync on gap. **Note the interaction with
  §④** — deltas make rAF last-write-wins coalescing *illegal*; you'd have to apply every message to
  local state and coalesce only the *render*, not the *ingest*. Snapshots are a meaningfully
  simpler client.
- **Binary encoding.** `JSON.parse` is typically the largest per-message cost. MessagePack or
  protobuf cut it; FlatBuffers allow zero-copy field access with no parse step at all. Only
  available if you control the server or sit behind your own gateway.
- **A BFF / edge fan-out.** Your server holds one upstream connection and fans out to all clients.
  This lets you (a) pre-aggregate and *conflate server-side* — emit at a fixed 10Hz instead of
  on-change, so clients never receive the frames they'd discard, (b) hide credentials, (c) avoid
  every client paying the same parse cost, (d) add your own delta encoding. This is the
  "server-side aggregation" idea from §② taken all the way.
- **Feed-native throttling.** Some venues expose fixed-interval variants (`@100ms` depth streams).
  Free conflation — always check whether the feed offers it before building it client-side.
- **`permessage-deflate`** compression, and **backpressure detection** via `ws.bufferedAmount`
  (outbound) or rAF timestamp drift (a sign the client can't keep up, which you can respond to by
  reducing visible rows or requesting a coarser grouping).

### 5.8 Scheduling strategies

- **`startTransition`** (React 19) marks an update as interruptible. Applied to the trades tape, a
  book update or a click could preempt a trades render mid-flight. Useful when you have a clear
  priority ordering between two independent real-time streams.
- **Page Visibility API.** Explicitly unsubscribe or throttle on `visibilitychange`. `useOrderbook`
  gets this free via rAF; `useTrades` doesn't (finding #5). At the extreme, tear the socket down
  entirely for a backgrounded tab and re-subscribe on return — the reconnect logic already exists.
- **`requestIdleCallback`** for genuinely non-urgent work (analytics, persisting history) so it
  never competes with a frame.
- **`scheduler.postTask()`** where available, for explicit priority levels instead of the
  rAF/idle binary.

---

## 6. When to reach for what

| Symptom in a profile | Reach for |
|---|---|
| Many renders per frame; long "Scripting" bars | rAF coalescing ④ ← *already done* |
| Renders happen but most rows are unchanged | `memo` + field comparators ⑧ ← *already done* |
| `memo` bails out zero times | Look for a fresh function/object prop ⑨ |
| Whole tree re-renders on any update | Fine-grained store / `useSyncExternalStore` §5.4 |
| Main thread busy in `JSON.parse` / normalize | Web Worker §5.1 |
| Main thread busy in style recalc / layout | `transform` over `width` §5.6, then canvas §5.3 |
| Long frames only when animating | Compositor-only properties, `contain` §5.6 |
| High bandwidth, high parse, unavoidable client-side | Protocol: deltas, binary, BFF conflation §5.7 |
| Many tabs, N sockets | `SharedWorker` §5.2 |
| Fine at 50 rows, dies at 500 | Virtualization, then canvas §5.3 |

**On virtualization specifically:** it's the reflexive answer to "long list is slow," and it is
*not* applicable here. All 100 rows are visible simultaneously — windowing adds scroll math and a
measurement layer to render exactly the same number of rows. It becomes correct when rows exceed
the viewport (a deep book, or a trades tape with real history).

---

## 7. How to measure

Optimization without measurement is folklore. The numbers that matter for this app:

- **Messages/sec vs renders/sec.** The single most important ratio here. If renders ≈ messages,
  coalescing is broken. If renders ≤ 60 while messages spike to 200, it's working. Instrument with
  two counters and log the ratio once a second.
- **Chrome DevTools → Performance.** Record 10s of live market. Look at the Main track: the split
  between Scripting / Rendering / Painting tells you *which* section of this doc applies. Look for
  frames exceeding ~16ms and for long tasks (>50ms) — those are input-latency events.
- **React DevTools Profiler**, with "Record why each component rendered" enabled. This is how you
  catch a broken memo: if all 100 rows appear in the flamegraph every commit, a prop is defeating
  the comparator.
- **`performance.mark` / `performance.measure`** around `processBook` for a precise per-call cost,
  visible in the DevTools timeline alongside everything else.
- **`PerformanceObserver`** on `longtask` and on INP, so regressions are caught by data rather
  than by feel.
- **Frame pacing:** log `timestamp` deltas inside the rAF flush. Consistent ~16.7ms is healthy;
  clusters at 33ms mean you're dropping every other frame.

---

## 8. Explaining this in 60 seconds

> Real-time data has three clocks — the market's, the display's, and React's — and the whole design
> is about matching them. At the transport layer there's one multiplexed, ref-counted socket with
> backoff reconnect, and the price grouping is pushed to the server so we never download or bucket
> levels we'd throw away. At the ingest layer, book messages land in a ref and flush once per
> animation frame, so render rate is capped at the display refresh no matter how fast the market
> moves — that's safe specifically because the feed sends full snapshots, so last-write-wins is
> lossless. Trades take the opposite approach — they're events, not snapshots, so instead of
> coalescing they go into a bounded buffer. At the render layer, rows are memoized with field-wise
> comparators because the hook allocates fresh objects each frame, and hover uses event delegation
> so no row ever receives a fresh function prop that would defeat that. Animation is entirely CSS
> and threshold-gated. The next structural step, if the main thread got busier, is moving the
> socket and parsing into a Web Worker — and the trap there is that naive `postMessage` cloning can
> cost more than the parse you saved, so you have to either diff in the worker or transfer a typed
> array.

---

## 9. Study questions

1. Why is `if (!rafRef.current)` load-bearing in `useOrderbook.ts:100`? What breaks without it?
2. `useOrderbook` coalesces, `useTrades` buffers. What property of each data stream forces that
   difference? What would break if you swapped them?
3. React 18 has automatic batching. Explain precisely why that doesn't make the rAF coalescing
   redundant.
4. `Row`'s comparator is hand-written. Why can't `React.memo`'s default — or the React Compiler —
   do this job?
5. Someone adds `onClick={() => selectRow(i)}` to `<Row>`. What's the frame-by-frame cost, and how
   would you catch it in a profiler?
6. Why does `Row.tsx:52` read `offsetWidth` and throw the value away? What does that cost, and why
   is it acceptable here?
7. You move parsing into a Web Worker and the profile gets *worse*. Give two plausible causes and
   the fix for each.
8. If Hyperliquid switched from snapshots to deltas, which parts of this pipeline would have to
   change, and which would survive untouched?
9. The depth bar transitions `width`. Why is `transform: scaleX()` cheaper, and what does the
   browser do differently?
10. Why does the WS `unsubscribe` frame only fire when the last handler for a key is removed
    (`index.ts:89-95`)? What bug appears if you unsubscribe on every cleanup?
11. Where would you add a Web Worker *first* — parsing, diffing, or rendering — and what
    measurement would justify the choice?

---

## Reference map

| Concern | File |
|---|---|
| Socket, multiplexing, ref-counting, reconnect | `app/utils/websocket/index.ts` |
| rAF coalescing, book processing, grouping params | `app/hooks/useOrderbook/useOrderbook.ts` |
| Trade buffering, log-scale normalization | `app/hooks/useTrades/useTrades.ts` |
| Memoized row + flash animation | `app/components/orderbook/Row.tsx` |
| Event delegation, hover summary | `app/components/orderbook/Orders.tsx` |
| Throttled price tick | `app/components/orderbook/SpreadRow.tsx` |
| `ResizeObserver` + direct DOM mutation | `app/components/MarketHeader.tsx` |
| Tuning knobs (row caps, buffers, thresholds) | `app/constants.ts` |
| CSS transitions and keyframes | `styles/global.css` |
