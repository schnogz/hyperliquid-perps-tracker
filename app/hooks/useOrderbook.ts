'use client';

import type { OrderbookData, OrderbookLevel, WsBookData } from '@/app/types';
import { useEffect, useRef, useState } from 'react';
import { Channel, MAX_BOOK_ROWS, PRICE_DIGITS } from '@/app/constants';
import { formatPrice, WsConnection } from '@/app/utils';

function groupingToWsParams(step: number, coin: string): { nSigFigs: number; mantissa?: number } {
  const digits = PRICE_DIGITS[coin] ?? 5;

  if (step === 5) {
    return { nSigFigs: digits, mantissa: 5 };
  }

  const exp = Math.round(Math.log10(step));
  return { nSigFigs: Math.max(digits - exp, 1) };
}

function buildLevels(raw: { px: string; sz: string; n: number }[]): OrderbookLevel[] {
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

function processBook(data: WsBookData): OrderbookData {
  const bids = buildLevels(data.levels[0]);
  const asks = buildLevels(data.levels[1]);

  const bestBid = bids[0]?.price ?? 0;
  const bestAsk = asks[0]?.price ?? 0;
  const spread = bestAsk - bestBid;
  const spreadPct = bestAsk > 0 ? (spread / bestAsk) * 100 : 0;

  return { bids, asks: asks.reverse(), spread, spreadPct, time: data.time };
}

export function useOrderbook(coin: string, grouping: number) {
  const [data, setData] = useState<OrderbookData | null>(null);
  const latestRef = useRef<WsBookData | null>(null);
  const rafRef = useRef<number | null>(null);
  const coinRef = useRef(coin);
  coinRef.current = coin;

  // Reset on coin change so the skeleton loader appears
  useEffect(() => {
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setData(null);
    latestRef.current = null;
  }, [coin]);

  // Subscribe to the shared WS connection; re-runs on coin or grouping change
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
