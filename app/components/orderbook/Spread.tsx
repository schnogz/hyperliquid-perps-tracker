import cx from 'classnames';
import { formatPrice } from '@/app/lib/format';

type SpreadProps = {
  spread: number;
  spreadPct: number;
  lastPrice: number | null;
  priceDirection: 'up' | 'down' | null;
};

export function Spread({ spreadPct, lastPrice, priceDirection }: SpreadProps) {
  return (
    <div className="flex items-center justify-between border-y border-ob-border/80 bg-white/[0.01] px-3 py-2 font-mono leading-6">
      <span className={cx('text-[18px] font-bold', {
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
