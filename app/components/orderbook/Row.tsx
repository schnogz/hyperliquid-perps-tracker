'use client';

import type { Side } from '@/app/constants';
import type { OrderbookLevel } from '@/app/types';
import cx from 'classnames';
import { memo, useEffect, useRef } from 'react';
import { DEPTH_BAR_COLORS, FLASH_THRESHOLD } from '@/app/constants';
import { formatQty, formatUsd } from '@/app/utils';

type RowProps = {
  level: OrderbookLevel;
  maxTotal: number;
  side: Side;
  isUsdc: boolean;
  isHighlighted?: boolean;
  index: number;
};

function RowInner({ level, maxTotal, side, isUsdc, isHighlighted, index }: RowProps) {
  // Depth bar width as % of the largest cumulative total across both sides
  const depthPct = maxTotal > 0 ? (level.total / maxTotal) * 100 : 0;
  const barColor = side === 'bid' ? DEPTH_BAR_COLORS.bid : DEPTH_BAR_COLORS.ask;
  const priceColor = side === 'bid' ? 'text-ob-green' : 'text-ob-red';

  const rowRef = useRef<HTMLDivElement>(null);
  const prevSize = useRef(level.size);

  useEffect(() => {
    const prev = prevSize.current;
    prevSize.current = level.size;

    if (prev === 0 || level.size === 0) {
      return;
    }

    // flash row when the size change exceeds FLASH_THRESHOLD (e.g. 50%)
    const delta = Math.abs(level.size - prev) / prev;
    if (delta < FLASH_THRESHOLD) {
      return;
    }

    const el = rowRef.current;
    if (!el) {
      return;
    }

    // Remove then re-add the class to restart the CSS animation.
    // The void offsetWidth forces a reflow between remove/add so the
    // browser treats it as a new animation rather than a no-op.
    const cls = side === 'bid' ? 'row-flash-bid' : 'row-flash-ask';
    el.classList.remove('row-flash-bid', 'row-flash-ask');
    void el.offsetWidth;
    el.classList.add(cls);
  }, [level.size, side]);

  return (
    <div
      ref={rowRef}
      data-index={index}
      className={cx('relative flex cursor-default items-center px-3 py-[3px] font-mono text-[13px] leading-5', { 'opacity-60': isHighlighted === false })}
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
  && prev.isHighlighted === next.isHighlighted
  && prev.index === next.index);
