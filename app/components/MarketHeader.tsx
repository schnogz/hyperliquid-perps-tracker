'use client';

import type { MarketStats } from '@/app/types';
import cx from 'classnames';
import { useCallback, useRef } from 'react';
import { formatPrice, formatUsd } from '@/app/utils';

type MarketHeaderProps = {
  stats: MarketStats | null;
  lastPrice: number | null;
  priceDirection: 'up' | 'down' | null;
};

function StatLine({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex shrink-0 flex-col gap-0.5">
      <span className="text-[11px] text-ob-secondary">{label}</span>
      <span className={cx('whitespace-nowrap text-[14px] font-semibold', color ?? 'text-ob-primary')}>{value}</span>
    </div>
  );
}

const STATS_GAP = 28; // 28px between each stat

export function MarketHeader({ stats, lastPrice, priceDirection }: MarketHeaderProps) {
  const visibleRef = useRef(7);
  const roRef = useRef<ResizeObserver | null>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  // measures stat items against available width, hiding overflow items via display:none.
  // NOTE: direct DOM mutation instead of React state to avoid re-render loops during ResizeObserver.
  const outerRef = useCallback((el: HTMLDivElement | null) => {
    if (roRef.current) {
      roRef.current.disconnect();
      roRef.current = null;
    }
    if (!el) {
      return;
    }

    const measure = () => {
      const inner = innerRef.current;
      if (!inner) {
        return;
      }

      const children = Array.from(inner.children) as HTMLElement[];

      // show all children so we can measure their natural widths
      for (const c of children) {
        c.style.display = '';
      }

      const available = el.clientWidth;
      let used = 0;
      let count = 0;

      for (const child of children) {
        const w = child.offsetWidth;
        const needed = count > 0 ? STATS_GAP + w : w;
        if (used + needed > available) {
          break;
        }
        used += needed;
        count++;
      }

      // hide overflow items
      const final = Math.max(1, count);
      for (let i = 0; i < children.length; i++) {
        children[i]!.style.display = i >= final ? 'none' : '';
      }
      visibleRef.current = final;
    };

    measure();
    roRef.current = new ResizeObserver(measure);
    roRef.current.observe(el);
  }, []);

  if (!stats) {
    return null;
  }

  const priceColor = priceDirection === 'up' ? 'text-ob-green' : priceDirection === 'down' ? 'text-ob-red' : 'text-ob-primary';
  const changeColor = stats.dayChange >= 0 ? 'text-ob-green' : 'text-ob-red';
  const changeSign = stats.dayChange >= 0 ? '+' : '';

  return (
    <div ref={outerRef} className="min-w-0 flex-1 overflow-hidden px-3 py-1.5">
      <div ref={innerRef} className="flex items-center gap-7">
        <StatLine label="Price" value={lastPrice !== null ? formatPrice(lastPrice) : '—'} color={priceColor} />
        <StatLine label="24h Change" value={`${changeSign}${formatPrice(Math.round(stats.dayChange))}/${changeSign}${stats.dayChangePct.toFixed(2)}%`} color={changeColor} />
        <StatLine label="Mark" value={formatPrice(stats.markPx)} />
        <StatLine label="Funding" value={`${stats.funding >= 0 ? '+' : ''}${stats.funding.toFixed(4)}%`} color={stats.funding <= 0 ? 'text-ob-green' : 'text-ob-red'} />
        <StatLine label="24h Volume" value={`$${formatUsd(stats.dayNtlVlm)}`} />
        <StatLine label="Open Interest" value={`$${formatUsd(stats.openInterest)}`} />
      </div>
    </div>
  );
}
