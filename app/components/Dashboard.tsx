'use client';

import type { MarketStats } from '@/app/types';
import { useCallback, useEffect, useState } from 'react';
import { MarketHeader, Orderbook, TradingPairDropdown } from '@/app/components';
import { COINS, DEFAULT_GROUPING, GROUPINGS, Tab, USDC } from '@/app/constants';
import { useMarketStats, useOrderbook, usePriceDirection, useTrades } from '@/app/hooks';
import { formatPrice } from '@/app/utils';

// SSR-safe query string reader for useState lazy initializers.
// Returns null during server render so defaults are used; on the client
// the real URL value is read, avoiding a flash of incorrect state.
const getQsParam = (key: string): string | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  return new URLSearchParams(window.location.search).get(key);
};

export function Dashboard({ initialMarketStats }: { initialMarketStats: MarketStats | null }) {
  const [coin, setCoin] = useState(() => {
    const raw = getQsParam('coin');
    return raw && (COINS as readonly string[]).includes(raw) ? raw : 'BTC';
  });
  const [grouping, setGrouping] = useState(() => {
    const g = Number(getQsParam('grouping'));
    return (GROUPINGS as readonly number[]).includes(g) ? g : DEFAULT_GROUPING;
  });
  const [tab, setTab] = useState(() => getQsParam('tab') === Tab.Trades ? Tab.Trades : Tab.Orders);
  const [unit, setUnit] = useState(() => getQsParam('unit') === USDC ? USDC : coin);

  // Sync state → URL
  useEffect(() => {
    const params = new URLSearchParams({ coin, grouping: String(grouping), tab, unit });
    window.history.replaceState(null, '', `?${params.toString()}`);
  }, [coin, grouping, tab, unit]);

  // Reset unit when coin changes (after mount)
  const handleCoinChange = useCallback((newCoin: string) => {
    setCoin(newCoin);
    setUnit(newCoin);
  }, []);

  const { data } = useOrderbook(coin, grouping);
  const trades = useTrades(coin);
  // Server-prefetched stats are used as initialData only for the default coin (BTC)
  const marketStats = useMarketStats(coin, coin === 'BTC' ? initialMarketStats : undefined);

  // Most recent trade price drives the spread display and browser tab title
  const lastPrice = trades[0]?.price ?? null;
  const priceDirection = usePriceDirection(lastPrice);

  useEffect(() => {
    if (lastPrice !== null) {
      const caret = priceDirection === null ? '' : priceDirection === 'up' ? '▲ ' : '▼ ';
      document.title = `${caret}$${formatPrice(lastPrice)} · ${coin}-USDC`;
    } else {
      document.title = `${coin}-USDC · Orderbook`;
    }
  }, [lastPrice, priceDirection, coin]);

  return (
    <main className="flex h-screen flex-col overflow-hidden md:grid md:grid-cols-[1fr_minmax(0,420px)] md:grid-rows-[48px_1fr]">
      {/* Header */}
      <div className="flex h-12 shrink-0 items-center border-b border-ob-border bg-ob-bg pl-1 md:col-start-1 md:row-start-1">
        <TradingPairDropdown value={coin} onChange={handleCoinChange} />
        <MarketHeader stats={marketStats} lastPrice={lastPrice} priceDirection={priceDirection} />
      </div>

      {/* Chart: hidden on mobile */}
      <div className="hidden items-center justify-center bg-ob-bg text-ob-secondary md:col-start-1 md:row-start-2 md:flex">
        Chart
      </div>

      {/* Orderbook: fills remaining space on mobile, sidebar on desktop */}
      <div className="min-h-0 flex-1 overflow-hidden md:col-start-2 md:row-span-2 md:row-start-1 md:border-l md:border-ob-border">
        <Orderbook
          data={data}
          coin={coin}
          trades={trades}
          lastPrice={lastPrice}
          priceDirection={priceDirection}
          grouping={grouping}
          onGroupingChange={setGrouping}
          tab={tab}
          onTabChange={setTab}
          unit={unit}
          onUnitChange={setUnit}
        />
      </div>
    </main>
  );
}
