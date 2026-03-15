'use client';

import type { Trade, WsTrade } from '@/app/lib/types';
import { useEffect, useRef, useState } from 'react';
import { Channel, TradeSide, WsSide } from '@/app/lib/constants';
import { formatPrice } from '@/app/lib/format';
import { createWsManager } from '@/app/lib/websocket';

const DISPLAY_TRADES = 50;
const BUFFER_SIZE = 200;

function formatTime(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function useTrades(coin: string) {
  const [trades, setTrades] = useState<Trade[]>([]);
  const bufferRef = useRef<Trade[]>([]);
  const logMaxRef = useRef(0);

  useEffect(() => {
    setTrades([]);
    bufferRef.current = [];
    logMaxRef.current = 0;

    const manager = createWsManager({
      onMessage: (msg) => {
        const typed = msg as { channel?: string; data?: WsTrade[] };
        if (typed.channel !== Channel.Trades || !typed.data) {
          return;
        }

        const newTrades: Trade[] = [];
        for (const raw of typed.data) {
          const price = Number.parseFloat(raw.px);
          const size = Number.parseFloat(raw.sz);
          const logSize = Math.log(1 + size);
          if (logSize > logMaxRef.current) {
            logMaxRef.current = logSize;
          }
          const barPct = logMaxRef.current > 0 ? (logSize / logMaxRef.current) * 100 : 0;
          newTrades.push({
            price,
            priceStr: formatPrice(price),
            size,
            sizeStr: raw.sz,
            side: raw.side === WsSide.Buy ? TradeSide.Buy : TradeSide.Sell,
            time: raw.time,
            timeStr: formatTime(raw.time),
            tid: raw.tid,
            barPct,
          });
        }

        const merged = [...newTrades.reverse(), ...bufferRef.current].slice(0, BUFFER_SIZE);
        bufferRef.current = merged;
        setTrades(merged.slice(0, DISPLAY_TRADES));
      },
    });

    manager.connect();
    manager.subscribe({ type: Channel.Trades, coin });

    return () => {
      manager.close();
    };
  }, [coin]);

  return trades;
}
