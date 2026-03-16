'use client';

import type { OrderbookData, OrderbookLevel, WsBookData } from '@/app/types';
import { useEffect, useRef, useState } from 'react';
import { Channel, MAX_BOOK_ROWS } from '@/app/constants';
import { formatPrice, WsConnection } from '@/app/utils';

// Converts a user-facing grouping step (e.g. 1, 10, 100) into the WS params `nSigFigs` and `mantissa`
// nSigFigs controls how many significant digits the server uses to bucket price levels
export const groupingToWsParams = (step: number, coin: string): { nSigFigs: number; mantissa?: number } => {
  // number of significant digits to display for each coin
  const PRICE_DIGITS: Record<string, number> = {
    BTC: 5,
    ETH: 4,
  };
  const digits = PRICE_DIGITS[coin] ?? 5;

  // step of 5 is a special case that uses the mantissa param instead of reducing nSigFigs
  if (step === 5) {
    return { nSigFigs: digits, mantissa: 5 };
  }

  // each order of magnitude in the step removes one significant digit
  const exp = Math.round(Math.log10(step));
  return { nSigFigs: Math.max(digits - exp, 1) };
};

// Parses raw WS levels into typed OrderbookLevels with running cumulative totals.
export function buildLevels(raw: { px: string; sz: string; n: number }[]): OrderbookLevel[] {
  const levels: OrderbookLevel[] = [];
  for (let i = 0; i < Math.min(raw.length, MAX_BOOK_ROWS); i++) {
    const entry = raw[i]!;
    const price = Number.parseFloat(entry.px);
    const size = Number.parseFloat(entry.sz);
    const prev = levels[i - 1];
    const sizeUsd = size * price;
    levels.push({
      price,
      priceStr: formatPrice(price),
      size,
      sizeStr: entry.sz,
      total: (prev?.total ?? 0) + size,
      sizeUsd,
      totalUsd: (prev?.totalUsd ?? 0) + sizeUsd,
      count: entry.n,
    });
  }
  return levels;
}

export function processBook(data: WsBookData): OrderbookData {
  const bids = buildLevels(data.levels[0]);
  const asks = buildLevels(data.levels[1]);

  const bestBid = bids[0]?.price ?? 0;
  const bestAsk = asks[0]?.price ?? 0;
  const spread = bestAsk - bestBid;
  const spreadPct = bestAsk > 0 ? (spread / bestAsk) * 100 : 0;

  // Asks are reversed so index 0 = highest price (top of screen), matching
  // the visual layout. This avoids a per-render copy in the component.
  return { bids, asks: asks.reverse(), spread, spreadPct, time: data.time };
}

export function useOrderbook(coin: string, grouping: number) {
  const [data, setData] = useState<OrderbookData | null>(null);
  // IMPORTANT: store the latest raw data in a ref and schedule a single rAF to process + setState,
  // so multiple WS updates within one frame are batched into one render (animation frame)
  const latestRef = useRef<WsBookData | null>(null);
  const rafRef = useRef<number | null>(null);
  const coinRef = useRef(coin);
  coinRef.current = coin;

  // reset on pair change so the skeleton loader appears
  useEffect(() => {
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setData(null);
    latestRef.current = null;
  }, [coin]);

  // subscribe to the WS connection; re-runs on coin or grouping change
  useEffect(() => {
    const flush = () => {
      rafRef.current = null;
      if (latestRef.current && latestRef.current.coin === coinRef.current) {
        setData(processBook(latestRef.current));
      }
    };

    const params = groupingToWsParams(grouping, coin);
    const unsubscribe = WsConnection.getInstance().subscribe(
      { type: Channel.L2Book, coin, ...params },
      (msg) => {
        const typed = msg as { channel?: string; data?: WsBookData };
        if (typed.channel !== Channel.L2Book || !typed.data || typed.data.coin !== coinRef.current) {
          return;
        }

        latestRef.current = typed.data;
        if (!rafRef.current) {
          rafRef.current = requestAnimationFrame(flush);
        }
      },
    );

    return () => {
      unsubscribe();
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [coin, grouping]);

  return { data };
}
