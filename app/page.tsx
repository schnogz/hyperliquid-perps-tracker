'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MarketHeader, Orderbook, TradingPairDropdown } from '@/app/components';
import { DEFAULT_GROUPING } from '@/app/constants';
import { useMarketStats, useOrderbook, useTrades } from '@/app/hooks';
import { formatPrice } from '@/app/utils';

export default function Page() {
  const [coin, setCoin] = useState('BTC');
  const [grouping, setGrouping] = useState(DEFAULT_GROUPING);
  const { data } = useOrderbook(coin, grouping);
  const trades = useTrades(coin);
  const marketStats = useMarketStats(coin);
  const prevPriceRef = useRef<number | null>(null);

  const lastPrice = trades[0]?.price ?? null;

  const priceDirection = useMemo(() => {
    if (lastPrice === null) {
      return null;
    }
    const prev = prevPriceRef.current;
    prevPriceRef.current = lastPrice;
    if (prev === null) {
      return null;
    }
    return lastPrice >= prev ? 'up' as const : 'down' as const;
  }, [lastPrice]);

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
        <TradingPairDropdown value={coin} onChange={setCoin} />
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
        />
      </div>
    </main>
  );
}
