'use client';

import type { MarketStats } from '@/app/lib/types';
import { useEffect, useRef, useState } from 'react';

const API_URL = 'https://api.hyperliquid.xyz/info';
const POLL_INTERVAL = 5000;

type AssetCtx = {
  markPx: string;
  oraclePx: string;
  prevDayPx: string;
  dayNtlVlm: string;
  funding: string;
  openInterest: string;
};

type MetaResponse = [
  { universe: { name: string }[] },
  AssetCtx[],
];

export function useMarketStats(coin: string) {
  const [stats, setStats] = useState<MarketStats | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchStats() {
      try {
        const res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
        });
        const data = await res.json() as MetaResponse;
        if (cancelled) {
          return;
        }

        const [meta, ctxs] = data;
        const idx = meta.universe.findIndex(u => u.name === coin);
        if (idx === -1) {
          return;
        }

        const ctx = ctxs[idx];
        if (!ctx) {
          return;
        }
        const markPx = Number.parseFloat(ctx.markPx);
        const oraclePx = Number.parseFloat(ctx.oraclePx);
        const prevDayPx = Number.parseFloat(ctx.prevDayPx);
        const dayChange = markPx - prevDayPx;
        const dayChangePct = prevDayPx > 0 ? (dayChange / prevDayPx) * 100 : 0;

        setStats({
          markPx,
          oraclePx,
          prevDayPx,
          dayChange,
          dayChangePct,
          dayNtlVlm: Number.parseFloat(ctx.dayNtlVlm),
          openInterest: Number.parseFloat(ctx.openInterest) * markPx,
          funding: Number.parseFloat(ctx.funding) * 100,
        });
      } catch {
        // silently retry on next interval
      }
    }

    fetchStats();
    timerRef.current = setInterval(fetchStats, POLL_INTERVAL);

    return () => {
      cancelled = true;
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [coin]);

  return stats;
}
