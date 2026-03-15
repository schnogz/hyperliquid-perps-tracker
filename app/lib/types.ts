import type { TradeSide, WsSide } from '@/app/lib/constants';

export type WsLevel = {
  px: string;
  sz: string;
  n: number;
};

export type WsBookData = {
  coin: string;
  levels: [WsLevel[], WsLevel[]];
  time: number;
};

export type OrderbookLevel = {
  price: number;
  priceStr: string;
  size: number;
  sizeStr: string;
  total: number;
  sizeUsd: number;
  totalUsd: number;
  count: number;
};

export type WsTrade = {
  coin: string;
  side: WsSide;
  px: string;
  sz: string;
  time: number;
  tid: number;
};

export type Trade = {
  price: number;
  priceStr: string;
  size: number;
  sizeStr: string;
  side: TradeSide;
  time: number;
  timeStr: string;
  tid: number;
  barPct: number;
};

export type MarketStats = {
  markPx: number;
  oraclePx: number;
  prevDayPx: number;
  dayChange: number;
  dayChangePct: number;
  dayNtlVlm: number;
  openInterest: number;
  funding: number;
};

export type OrderbookData = {
  bids: OrderbookLevel[];
  asks: OrderbookLevel[];
  spread: number;
  spreadPct: number;
  time: number;
};
