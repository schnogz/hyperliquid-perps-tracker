'use client';

import type { OrderbookData, Trade } from '@/app/types';
import cx from 'classnames';
import { useEffect, useState } from 'react';
import { Tab } from '@/app/constants';
import { Orders } from './Orders';
import { Trades } from './Trades';

type OrderbookProps = {
  data: OrderbookData | null;
  coin: string;
  trades: Trade[];
  lastPrice: number | null;
  priceDirection: 'up' | 'down' | null;
  grouping: number;
  onGroupingChange: (n: number) => void;
};

const TABS = [Tab.Orders, Tab.Trades] as const;

export function Orderbook({ data, coin, trades, lastPrice, priceDirection, grouping, onGroupingChange }: OrderbookProps) {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.Orders);
  const [unit, setUnit] = useState(coin);

  // Reset unit when the active coin changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setUnit(coin);
  }, [coin]);

  return (
    <div className="flex size-full flex-col overflow-hidden bg-ob-bg">
      {/* Tabs */}
      <div className="flex h-12 shrink-0 items-stretch border-b border-ob-border">
        {TABS.map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cx('relative flex flex-1 items-center justify-center text-sm font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors', {
              'text-white after:bg-blue-500': activeTab === tab,
              'text-ob-secondary after:bg-transparent hover:text-ob-primary': activeTab !== tab,
            })}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {activeTab === Tab.Orders
          ? (
              <Orders
                data={data}
                coin={coin}
                unit={unit}
                setUnit={setUnit}
                grouping={grouping}
                onGroupingChange={onGroupingChange}
                lastPrice={lastPrice}
                priceDirection={priceDirection}
              />
            )
          : (
              <Trades trades={trades} coin={coin} />
            )}
      </div>
    </div>
  );
}
