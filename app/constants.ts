// ─── API ───

// Hyperliquid WS endpoint for orderbooks
export const HYPERLIQUID_WS_URL = 'wss://api.hyperliquid.xyz/ws';

// max ws reconnect delay
export const WS_MAX_RECONNECT_DELAY = 30_000;

// Hyperliquid REST endpoint for market metadata
export const HYPERLIQUID_API_URL = 'https://api.hyperliquid.xyz/info';

// how often to refresh market data
export const MARKET_STATS_REFRESH_INTERVAL = 5000;

// ─── Orderbook ───

// number of price level groupings to calcuate per side (bids/asks)
export const MAX_BOOK_ROWS = 50;

// available price grouping steps shown in the orderbook toolbar
// NOTE: values map to a WS nSigFigs/mantissa param via groupingToWsParams()
export const GROUPINGS = [1, 5, 10, 100, 1000] as const;

// default grouping when the app loads (must be a member of GROUPINGS).
export const DEFAULT_GROUPING = 1;

// ─── Trades ───

// max number of trades visible in the trades list
export const DISPLAY_TRADES = 50;

// buffer of recent trades used to compute the running log-max for depth bar sizing
// NOTE: larger buffer = more stable bar widths, but uses more memory
export const TRADE_BUFFER_SIZE = 200;

// ─── Animations ───

// minimum order depth change at a price level to trigger a row flash.
export const FLASH_THRESHOLD = 0.5; // 50%

// Minimum time (ms) between spread price tick animations. Prevents strobing
// during high-frequency price changes. Matches the CSS animation duration.
export const TICK_COOLDOWN = 400;

// colors of depth bars
export const DEPTH_BAR_COLORS = {
  bid: 'rgba(35, 120, 65, 0.20)',
  ask: 'rgba(150, 45, 45, 0.20)',
  buy: 'rgba(35, 120, 65, 0.35)',
  sell: 'rgba(150, 45, 45, 0.35)',
} as const;

// ─── Price formatting ───

// number of significant digits to display for each coin
// Used to compute WS nSigFigs param for price grouping.
export const PRICE_DIGITS: Record<string, number> = {
  BTC: 5,
  ETH: 4,
};

// ─── Enums ───

export enum Side {
  Bid = 'bid',
  Ask = 'ask',
}

export enum TradeSide {
  Buy = 'buy',
  Sell = 'sell',
}

export enum WsSide {
  Buy = 'B',
  Sell = 'A',
}

export enum Channel {
  L2Book = 'l2Book',
  Trades = 'trades',
}

export enum Tab {
  Orders = 'Orders',
  Trades = 'Trades',
}

export const USDC = 'USDC' as const;
