'use client';

import type { MarketStats } from '@/app/lib/types';
import { useQuery } from '@tanstack/react-query';

const API_URL = 'https://api.hyperliquid.xyz/info';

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

async function fetchMarketStats(coin: string): Promise<MarketStats | null> {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
  });
  const data = await res.json() as MetaResponse;

  const [meta, ctxs] = data;
  const idx = meta.universe.findIndex(u => u.name === coin);
  if (idx === -1) {
    return null;
  }

  const ctx = ctxs[idx];
  if (!ctx) {
    return null;
  }

  const markPx = Number.parseFloat(ctx.markPx);
  const oraclePx = Number.parseFloat(ctx.oraclePx);
  const prevDayPx = Number.parseFloat(ctx.prevDayPx);
  const dayChange = markPx - prevDayPx;
  const dayChangePct = prevDayPx > 0 ? (dayChange / prevDayPx) * 100 : 0;

  return {
    markPx,
    oraclePx,
    prevDayPx,
    dayChange,
    dayChangePct,
    dayNtlVlm: Number.parseFloat(ctx.dayNtlVlm),
    openInterest: Number.parseFloat(ctx.openInterest) * markPx,
    funding: Number.parseFloat(ctx.funding) * 100,
  };
}

export function useMarketStats(coin: string) {
  const { data } = useQuery({
    queryKey: ['marketStats', coin],
    queryFn: () => fetchMarketStats(coin),
    refetchInterval: 5000,
  });

  return data ?? null;
}
