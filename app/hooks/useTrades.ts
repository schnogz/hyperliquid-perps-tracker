'use client';

import type { Trade, WsTrade } from '@/app/types';
import { useEffect, useRef, useState } from 'react';
import { Channel, DISPLAY_TRADES, TRADE_BUFFER_SIZE, TradeSide, WsSide } from '@/app/constants';
import { formatPrice, formatTradeTime, WsConnection } from '@/app/utils';

export function useTrades(coin: string) {
  const [trades, setTrades] = useState<Trade[]>([]);
  // buffer holds more trades than displayed so the log-max stays stable
  const bufferRef = useRef<Trade[]>([]);
  // running max of log(1+size) across all buffered trades, used to normalize depth bar widths
  // NOTE: log scale prevents large whale trades from squashing all other bars to near-zero.
  const logMaxRef = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setTrades([]);
    bufferRef.current = [];
    logMaxRef.current = 0;

    const unsubscribe = WsConnection.getInstance().subscribe(
      { type: Channel.Trades, coin },
      (msg) => {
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
            timeStr: formatTradeTime(raw.time),
            tid: raw.tid,
            barPct,
          });
        }

        // prepend newest trades (reversed to chronological order) and cap the buffer
        const merged = [...newTrades.reverse(), ...bufferRef.current].slice(0, TRADE_BUFFER_SIZE);
        bufferRef.current = merged;
        setTrades(merged.slice(0, DISPLAY_TRADES));
      },
    );

    return () => {
      unsubscribe();
    };
  }, [coin]);

  return trades;
}
