'use client';

import type { Trade } from '@/app/types';
import cx from 'classnames';
import { memo } from 'react';
import { DEPTH_BAR_COLORS, TradeSide } from '@/app/constants';

type TradesProps = {
  trades: Trade[];
  coin: string;
};

function TradeRowInner({ trade }: { trade: Trade }) {
  const barColor = trade.side === TradeSide.Buy ? DEPTH_BAR_COLORS.buy : DEPTH_BAR_COLORS.sell;

  return (
    <div className="flex items-center px-3 py-px font-mono text-[13px] leading-5">
      <span className="w-16 pr-2">
        <div
          className="h-3 rounded-sm"
          style={{ width: `${trade.barPct}%`, backgroundColor: barColor }}
        />
      </span>
      <span className={cx('flex-1 text-left', trade.side === TradeSide.Buy ? 'text-ob-green' : 'text-ob-red')}>
        {trade.priceStr}
      </span>
      <span className="flex-1 text-right text-ob-primary">
        {trade.sizeStr}
      </span>
      <span className="flex-1 text-right text-ob-secondary">
        {trade.timeStr}
      </span>
    </div>
  );
}

const TradeRow = memo(TradeRowInner, (prev, next) => prev.trade.tid === next.trade.tid);

export function Trades({ trades, coin }: TradesProps) {
  if (trades.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-ob-secondary">
        Waiting for trades...
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center border-b border-ob-border px-3 py-1.5 text-[12px] font-medium text-ob-secondary">
        <span className="w-16" />
        <span className="flex-1 text-left">Price (USDC)</span>
        <span className="flex-1 text-right">
          Size (
          {coin}
          )
        </span>
        <span className="flex-1 text-right">Time</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {trades.map(trade => (
          <TradeRow key={trade.tid} trade={trade} />
        ))}
      </div>
    </>
  );
}
