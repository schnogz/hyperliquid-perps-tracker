'use client';

import type { OrderbookData, Trade } from '@/app/types';
import cx from 'classnames';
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
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  unit: string;
  onUnitChange: (u: string) => void;
};

const TABS = [Tab.Orders, Tab.Trades] as const;

export function Orderbook({ data, coin, trades, lastPrice, priceDirection, grouping, onGroupingChange, tab, onTabChange, unit, onUnitChange }: OrderbookProps) {
  return (
    <div className="flex size-full flex-col overflow-hidden bg-ob-bg">
      {/* Tabs */}
      <div className="flex h-12 shrink-0 items-stretch border-b border-ob-border">
        {TABS.map(t => (
          <button
            key={t}
            type="button"
            onClick={() => onTabChange(t)}
            className={cx('relative flex flex-1 items-center justify-center text-sm font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors', {
              'text-white after:bg-blue-500': tab === t,
              'text-ob-secondary after:bg-transparent hover:text-ob-primary': tab !== t,
            })}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {tab === Tab.Orders
          ? (
              <Orders
                data={data}
                coin={coin}
                unit={unit}
                onUnitChange={onUnitChange}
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
