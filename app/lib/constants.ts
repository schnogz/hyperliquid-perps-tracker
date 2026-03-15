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

export const GROUPINGS = [1, 5, 10, 100, 1000] as const;

export const DEFAULT_GROUPING = 1;

export const BAR_COLORS = {
  bid: 'rgba(35, 120, 65, 0.20)',
  ask: 'rgba(150, 45, 45, 0.20)',
  buy: 'rgba(35, 120, 65, 0.35)',
  sell: 'rgba(150, 45, 45, 0.35)',
} as const;

// Number of digits in the typical price for each coin
const PRICE_DIGITS: Record<string, number> = {
  BTC: 5,
  ETH: 4,
};

export function groupingToWsParams(step: number, coin: string): { nSigFigs: number; mantissa?: number } {
  const digits = PRICE_DIGITS[coin] ?? 5;

  if (step === 5) {
    return { nSigFigs: digits, mantissa: 5 };
  }

  const exp = Math.round(Math.log10(step));
  return { nSigFigs: Math.max(digits - exp, 1) };
}
