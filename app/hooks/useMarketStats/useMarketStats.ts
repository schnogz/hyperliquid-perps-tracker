'use client';

import type { MarketStats } from '@/app/types';
import { useQuery } from '@tanstack/react-query';
import { HYPERLIQUID_API_URL, MARKET_STATS_REFRESH_INTERVAL } from '@/app/constants';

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

export async function fetchMarketStats(coin: string): Promise<MarketStats | null> {
  const res = await fetch(HYPERLIQUID_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
  });
  const data = await res.json() as MetaResponse;

  // since response is a tuple: [metadata with asset names, array of per-asset contexts],
  // find the coin's index in the universe to look up its context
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
  const prevDayPx = Number.parseFloat(ctx.prevDayPx);
  const dayChange = markPx - prevDayPx;
  const dayChangePct = prevDayPx > 0 ? (dayChange / prevDayPx) * 100 : 0;

  return {
    markPx,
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
    refetchInterval: MARKET_STATS_REFRESH_INTERVAL,
  });

  return data ?? null;
}
