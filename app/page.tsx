'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MarketBar } from '@/app/components/MarketBar';
import { Orderbook } from '@/app/components/orderbook/Orderbook';
import { TradingPairDropdown } from '@/app/components/TradingPairDropdown';
import { useMarketStats } from '@/app/hooks/useMarketStats';
import { useOrderbook } from '@/app/hooks/useOrderbook';
import { useTrades } from '@/app/hooks/useTrades';
import { DEFAULT_GROUPING } from '@/app/lib/constants';
import { formatPrice } from '@/app/lib/format';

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
    <main className="flex h-screen overflow-hidden">
      {/* Left: top bar + chart */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar: pair selector + market stats */}
        <div className="flex shrink-0 items-center border-b border-ob-border bg-ob-bg pl-1">
          <TradingPairDropdown value={coin} onChange={setCoin} />
          <MarketBar stats={marketStats} lastPrice={lastPrice} priceDirection={priceDirection} />
        </div>

        {/* Chart placeholder */}
        <div className="flex flex-1 items-center justify-center bg-ob-bg text-ob-secondary">
          Chart
        </div>
      </div>

      {/* Orderbook: full window height */}
      <div className="h-full w-[420px] shrink-0 border-l border-ob-border">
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
