'use client';

import type { OrderbookData, OrderbookLevel, WsBookData } from '@/app/lib/types';
import { useEffect, useRef, useState } from 'react';
import { Channel, groupingToWsParams } from '@/app/lib/constants';
import { formatPrice } from '@/app/lib/format';
import { createWsManager } from '@/app/lib/websocket';

const MAX_ROWS = 50;

function buildLevels(raw: { px: string; sz: string; n: number }[]): OrderbookLevel[] {
  const levels: OrderbookLevel[] = [];
  for (let i = 0; i < Math.min(raw.length, MAX_ROWS); i++) {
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

type SpreadInfo = { spread: number; spreadPct: number };

function processBook(data: WsBookData, trueSpread: SpreadInfo | null): OrderbookData {
  const bids = buildLevels(data.levels[0]);
  const asks = buildLevels(data.levels[1]);

  let spread: number;
  let spreadPct: number;
  if (trueSpread) {
    spread = trueSpread.spread;
    spreadPct = trueSpread.spreadPct;
  } else {
    const bestBid = bids[0]?.price ?? 0;
    const bestAsk = asks[0]?.price ?? 0;
    spread = bestAsk - bestBid;
    spreadPct = bestAsk > 0 ? (spread / bestAsk) * 100 : 0;
  }

  return { bids, asks, spread, spreadPct, time: data.time };
}

function computeSpread(data: WsBookData): SpreadInfo {
  const bestBid = data.levels[0][0] ? Number.parseFloat(data.levels[0][0].px) : 0;
  const bestAsk = data.levels[1][0] ? Number.parseFloat(data.levels[1][0].px) : 0;
  const spread = bestAsk - bestBid;
  const spreadPct = bestAsk > 0 ? (spread / bestAsk) * 100 : 0;
  return { spread, spreadPct };
}

export function useOrderbook(coin: string, grouping: number) {
  const [data, setData] = useState<OrderbookData | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const latestRef = useRef<WsBookData | null>(null);
  const rafRef = useRef<number | null>(null);
  const managerRef = useRef<ReturnType<typeof createWsManager> | null>(null);
  const spreadRef = useRef<SpreadInfo | null>(null);
  const coinRef = useRef(coin);
  coinRef.current = coin;

  // Finest-level WS for true spread (independent of grouping)
  useEffect(() => {
    const spreadManager = createWsManager({
      onMessage: (msg) => {
        const typed = msg as { channel?: string; data?: WsBookData };
        if (typed.channel !== Channel.L2Book || !typed.data) {
          return;
        }
        spreadRef.current = computeSpread(typed.data);
      },
    });

    spreadManager.connect();
    spreadManager.subscribe({ type: Channel.L2Book, coin, nSigFigs: 5 });

    return () => {
      spreadManager.close();
      spreadRef.current = null;
    };
  }, [coin]);

  // Main WS connection for book data
  useEffect(() => {
    setData(null);
    latestRef.current = null;

    const flush = () => {
      rafRef.current = null;
      if (latestRef.current && latestRef.current.coin === coinRef.current) {
        setData(processBook(latestRef.current, spreadRef.current));
      }
    };

    const manager = createWsManager({
      onMessage: (msg) => {
        const typed = msg as { channel?: string; data?: WsBookData };
        if (typed.channel !== Channel.L2Book || !typed.data || typed.data.coin !== coinRef.current) {
          return;
        }

        latestRef.current = typed.data;
        if (!rafRef.current) {
          rafRef.current = requestAnimationFrame(flush);
        }
      },
      onStatusChange: setIsConnected,
    });

    managerRef.current = manager;
    manager.connect();
    const params = groupingToWsParams(grouping, coin);
    manager.subscribe({ type: Channel.L2Book, coin, ...params });

    return () => {
      managerRef.current = null;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      manager.close();
    };
  }, [coin]);

  // Resubscribe on grouping change without clearing data
  useEffect(() => {
    if (managerRef.current) {
      const params = groupingToWsParams(grouping, coin);
      managerRef.current.subscribe({ type: Channel.L2Book, coin, ...params });
    }
  }, [grouping]);

  return { data, isConnected };
}
