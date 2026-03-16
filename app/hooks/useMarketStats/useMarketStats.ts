'use client';

import type { MarketStats } from '@/app/types';
import { useQuery } from '@tanstack/react-query';
import { MARKET_STATS_REFRESH_INTERVAL } from '@/app/constants';
import { fetchMarketStats } from './fetchMarketStats';

export { fetchMarketStats } from './fetchMarketStats';

export function useMarketStats(coin: string, initialData?: MarketStats | null) {
  const { data } = useQuery({
    queryKey: ['marketStats', coin],
    queryFn: () => fetchMarketStats(coin),
    refetchInterval: MARKET_STATS_REFRESH_INTERVAL,
    initialData: initialData ?? undefined,
  });

  return data ?? null;
}
