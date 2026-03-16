import cx from 'classnames';
import { useEffect, useRef } from 'react';
import { PRICE_TICK_COOLDOWN } from '@/app/constants';
import { formatPrice } from '@/app/utils';

type SpreadProps = {
  spread: number;
  spreadPct: number;
  lastPrice: number | null;
  priceDirection: 'up' | 'down' | null;
};

export function SpreadRow({ spreadPct, lastPrice, priceDirection }: SpreadProps) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const prevPrice = useRef(lastPrice);
  const lastTickAt = useRef(0);

  useEffect(() => {
    const el = spanRef.current;
    if (!el || lastPrice === null || lastPrice === prevPrice.current) {
      prevPrice.current = lastPrice;
      return;
    }
    prevPrice.current = lastPrice;

    // Throttle: skip animation if the last tick was too recent (prevents
    // strobing during high-frequency price changes)
    const now = performance.now();
    if (now - lastTickAt.current < PRICE_TICK_COOLDOWN) {
      return;
    }
    lastTickAt.current = now;

    // Restart CSS scale animation (reflow trick — same pattern as Row flash)
    el.classList.remove('price-tick');
    void el.offsetWidth;
    el.classList.add('price-tick');
  }, [lastPrice, priceDirection]);

  return (
    <div className="flex items-center justify-between border-y border-ob-border/80 bg-white/[0.01] px-3 py-2 font-mono leading-6">
      <span
        ref={spanRef}
        className={cx('inline-block origin-left rounded-sm px-1 text-[18px] font-bold', {
          'text-ob-green': priceDirection === 'up',
          'text-ob-red': priceDirection === 'down',
          'text-ob-primary': priceDirection === null,
        })}
      >
        {lastPrice !== null ? formatPrice(lastPrice) : '—'}
      </span>
      <span className="text-[13px] text-ob-secondary">
        Spread
        {' '}
        {spreadPct.toFixed(3)}
        %
      </span>
    </div>
  );
}
