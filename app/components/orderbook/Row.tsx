'use client';

import type { Side } from '@/app/lib/constants';
import type { OrderbookLevel } from '@/app/lib/types';
import cx from 'classnames';
import { memo } from 'react';
import { BAR_COLORS } from '@/app/lib/constants';
import { formatQty, formatUsd } from '@/app/lib/format';

type RowProps = {
  level: OrderbookLevel;
  maxTotal: number;
  side: Side;
  isUsdc: boolean;
  isHighlighted?: boolean;
  onMouseEnter?: () => void;
};

function RowInner({ level, maxTotal, side, isUsdc, isHighlighted, onMouseEnter }: RowProps) {
  const depthPct = maxTotal > 0 ? (level.total / maxTotal) * 100 : 0;

  const barColor = side === 'bid' ? BAR_COLORS.bid : BAR_COLORS.ask;

  const priceColor = side === 'bid' ? 'text-ob-green' : 'text-ob-red';

  return (
    <div
      className={cx('relative flex cursor-default items-center px-3 py-[3px] font-mono text-[13px] leading-5', { 'opacity-60': isHighlighted === false })}
      onMouseEnter={onMouseEnter}
    >
      {isHighlighted === true && (
        <div className="absolute inset-0 bg-white/[0.03]" />
      )}
      <div
        className="depth-bar absolute inset-y-0 right-0"
        style={{ width: `${depthPct}%`, backgroundColor: barColor }}
      />
      <span className={`relative z-10 flex-1 text-left ${priceColor}`}>
        {level.priceStr}
      </span>
      <span className="relative z-10 flex-1 text-right text-ob-primary">
        {isUsdc ? formatUsd(level.sizeUsd) : level.sizeStr}
      </span>
      <span className="relative z-10 flex-1 text-right text-ob-primary">
        {isUsdc ? formatUsd(level.totalUsd) : formatQty(level.total)}
      </span>
    </div>
  );
}

export const Row = memo(RowInner, (prev, next) =>
  prev.level.price === next.level.price
  && prev.level.size === next.level.size
  && prev.level.total === next.level.total
  && prev.level.count === next.level.count
  && prev.maxTotal === next.maxTotal
  && prev.isUsdc === next.isUsdc
  && prev.isHighlighted === next.isHighlighted);
