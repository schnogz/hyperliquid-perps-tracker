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
    <main className="flex h-screen flex-col overflow-hidden md:flex-row">
      {/* Mobile: header on top for all sizes */}
      <div className="flex h-12 shrink-0 items-center border-b border-ob-border bg-ob-bg pl-1 md:hidden">
        <TradingPairDropdown value={coin} onChange={setCoin} />
        <MarketBar stats={marketStats} lastPrice={lastPrice} priceDirection={priceDirection} />
      </div>

      {/* Mobile: orderbook below header */}
      <div className="min-h-0 flex-1 md:hidden">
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

      {/* Desktop: left column (header + chart) */}
      <div className="hidden min-w-0 flex-1 flex-col md:flex">
        <div className="flex h-12 shrink-0 items-center border-b border-ob-border bg-ob-bg pl-1">
          <TradingPairDropdown value={coin} onChange={setCoin} />
          <MarketBar stats={marketStats} lastPrice={lastPrice} priceDirection={priceDirection} />
        </div>
        <div className="flex flex-1 items-center justify-center bg-ob-bg text-ob-secondary">
          Chart
        </div>
      </div>

      {/* Desktop: orderbook sidebar */}
      <div className="hidden h-full w-[420px] shrink-0 border-l border-ob-border md:block">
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
