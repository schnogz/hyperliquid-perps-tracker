'use client';

import type { OrderbookData } from '@/app/types';
import cx from 'classnames';
import { useCallback, useState } from 'react';
import { GROUPINGS, Side, USDC } from '@/app/constants';
import { formatPrice, formatQty, formatUsd } from '@/app/utils';
import { LoadingSkeleton } from './LoadingSkeleton';
import { Row } from './Row';
import { SpreadRow } from './SpreadRow';

type HoverState = { side: Side; index: number } | null;

type OrdersProps = {
  data: OrderbookData | null;
  coin: string;
  unit: string;
  onUnitChange: (u: string) => void;
  grouping: number;
  onGroupingChange: (n: number) => void;
  lastPrice: number | null;
  priceDirection: 'up' | 'down' | null;
};

export function Orders({ data, coin, unit, onUnitChange, grouping, onGroupingChange, lastPrice, priceDirection }: OrdersProps) {
  const [hover, setHover] = useState<HoverState>(null);
  const clearHover = useCallback(() => setHover(null), []);

  // Event delegation: a single handler on the container reads the row's
  // data-index attribute instead of attaching a callback to each Row.
  const handleAskHover = useCallback((e: React.MouseEvent | React.FocusEvent) => {
    const idx = (e.target as HTMLElement).closest<HTMLElement>('[data-index]')?.dataset.index;
    if (idx != null) {
      setHover({ side: Side.Ask, index: Number(idx) });
    }
  }, []);

  const handleBidHover = useCallback((e: React.MouseEvent | React.FocusEvent) => {
    const idx = (e.target as HTMLElement).closest<HTMLElement>('[data-index]')?.dataset.index;
    if (idx != null) {
      setHover({ side: Side.Bid, index: Number(idx) });
    }
  }, []);

  if (!data) {
    return <LoadingSkeleton />;
  }

  // Asks are pre-reversed (index 0 = highest cumulative), bids are natural
  // order (last = highest cumulative). Use the larger of the two so depth
  // bars are normalized across both sides.
  const askMaxTotal = data.asks[0]?.total ?? 0;
  const bidMaxTotal = data.bids[data.bids.length - 1]?.total ?? 0;
  const maxTotal = Math.max(askMaxTotal, bidMaxTotal);
  const isUsdc = unit === USDC;
  const sizeLabel = unit;

  // When hovering a row, compute the cumulative summary (avg price, total qty,
  // total USD) from the spread up to that row. Shown in the toolbar overlay.
  let hoverSummary: { side: Side; avgPrice: number; totalQty: number; totalUsdc: number } | null = null;
  if (hover) {
    if (hover.side === Side.Ask) {
      const level = data.asks[hover.index];
      if (level) {
        hoverSummary = {
          side: Side.Ask,
          avgPrice: level.total > 0 ? level.totalUsd / level.total : 0,
          totalQty: level.total,
          totalUsdc: level.totalUsd,
        };
      }
    } else {
      const level = data.bids[hover.index];
      if (level) {
        hoverSummary = {
          side: Side.Bid,
          avgPrice: level.total > 0 ? level.totalUsd / level.total : 0,
          totalQty: level.total,
          totalUsdc: level.totalUsd,
        };
      }
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Controls toolbar with slide animation */}
      <div className="relative h-9 overflow-hidden">
        {/* Controls layer */}
        <div className={cx(
          'absolute inset-x-0 flex h-9 items-center gap-1 px-2 transition-transform duration-200 ease-in-out',
          hoverSummary ? '-translate-y-full' : 'translate-y-0',
        )}
        >
          {/* Grouping toggles */}
          <div className="flex overflow-hidden rounded border border-ob-border text-[11px] font-medium">
            {GROUPINGS.map(n => (
              <button
                key={n}
                type="button"
                onClick={() => onGroupingChange(n)}
                className={cx('px-2 py-0.5 transition-colors', {
                  'bg-ob-surface text-white': grouping === n,
                  'text-ob-secondary hover:text-ob-primary': grouping !== n,
                })}
              >
                {n.toLocaleString()}
              </button>
            ))}
          </div>
          <div className="flex-1" />
          {/* Unit toggles */}
          <div className="flex overflow-hidden rounded border border-ob-border text-[11px] font-medium">
            <button
              type="button"
              onClick={() => onUnitChange(coin)}
              className={cx('px-2 py-0.5 transition-colors', {
                'bg-ob-surface text-white': unit !== USDC,
                'text-ob-secondary hover:text-ob-primary': unit === USDC,
              })}
            >
              {coin}
            </button>
            <button
              type="button"
              onClick={() => onUnitChange(USDC)}
              className={cx('px-2 py-0.5 transition-colors', {
                'bg-ob-surface text-white': unit === USDC,
                'text-ob-secondary hover:text-ob-primary': unit !== USDC,
              })}
            >
              {USDC}
            </button>
          </div>
        </div>

        {/* Hover summary layer */}
        <div className={cx(
          'absolute inset-x-0 flex h-9 items-center px-3 font-mono text-[12px] text-ob-secondary/110 transition-transform duration-200 ease-in-out',
          hoverSummary ? 'translate-y-0' : 'translate-y-full',
        )}
        >
          {hoverSummary && (
            <>
              <span className="flex-1 text-left">
                ≈
                {formatPrice(hoverSummary.avgPrice)}
              </span>
              <span className="flex-1 text-right">
                {formatQty(hoverSummary.totalQty)}
                {' '}
                {coin}
              </span>
              <span className="flex-1 text-right">
                {formatUsd(hoverSummary.totalUsdc)}
                {' '}
                USDC
              </span>
            </>
          )}
        </div>
      </div>

      {/* Column headers */}
      <div className="flex items-center px-3 py-1 text-[12px] font-medium text-ob-secondary">
        <span className="flex-1 text-left">Price (USDC)</span>
        <span className="flex-1 text-right">
          Amount (
          {sizeLabel}
          )
        </span>
        <span className="flex-1 text-right">
          Total (
          {sizeLabel}
          )
        </span>
      </div>

      {/* Asks (reversed so lowest ask is at bottom, near spread) */}
      <div
        className="flex min-h-0 flex-1 flex-col justify-end gap-0.5 overflow-hidden"
        onMouseOver={handleAskHover}
        onFocus={handleAskHover}
        onMouseLeave={clearHover}
      >
        {data.asks.map((level, i) => {
          const highlighted = hover ? (hover.side === Side.Ask && i >= hover.index) : undefined;
          return (
            <Row
              key={level.price}
              level={level}
              maxTotal={maxTotal}
              side={Side.Ask}
              isUsdc={isUsdc}
              isHighlighted={highlighted}
              index={i}
            />
          );
        })}
      </div>

      {/* Spread */}
      <SpreadRow
        spread={data.spread}
        spreadPct={data.spreadPct}
        lastPrice={lastPrice}
        priceDirection={priceDirection}
      />

      {/* Bids */}
      <div
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden"
        onMouseOver={handleBidHover}
        onFocus={handleBidHover}
        onMouseLeave={clearHover}
      >
        {data.bids.map((level, i) => {
          const highlighted = hover ? (hover.side === Side.Bid && i <= hover.index) : undefined;
          return (
            <Row
              key={level.price}
              level={level}
              maxTotal={maxTotal}
              side={Side.Bid}
              isUsdc={isUsdc}
              isHighlighted={highlighted}
              index={i}
            />
          );
        })}
      </div>
    </div>
  );
}
