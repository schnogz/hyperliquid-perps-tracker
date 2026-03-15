import type { MarketStats } from '@/app/lib/types';
import cx from 'classnames';
import { formatPrice, formatUsd } from '@/app/lib/format';

type MarketBarProps = {
  stats: MarketStats | null;
};

const StatLine = ({ label, value, color }: { label: string; value: string; color?: string }) => {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] text-ob-secondary">{label}</span>
      <span className={cx('text-[12px] font-medium', color ?? 'text-ob-primary')}>{value}</span>
    </div>
  );
};

export function MarketBar({ stats }: MarketBarProps) {
  if (!stats) {
    return null;
  }

  const changeColor = stats.dayChange >= 0 ? 'text-ob-green' : 'text-ob-red';
  const changeSign = stats.dayChange >= 0 ? '+' : '';

  return (
    <div className="flex items-center gap-5 overflow-x-auto px-3 py-1.5">
      <StatLine label="Mark" value={formatPrice(stats.markPx)} />
      <StatLine label="Oracle" value={formatPrice(stats.oraclePx)} />
      <StatLine
        label="24h Change"
        value={`${changeSign}${formatPrice(Math.round(stats.dayChange))} / ${changeSign}${stats.dayChangePct.toFixed(2)}%`}
        color={changeColor}
      />
      <StatLine label="24h Volume" value={`$${formatUsd(stats.dayNtlVlm)}`} />
      <StatLine label="Open Interest" value={`$${formatUsd(stats.openInterest)}`} />
    </div>
  );
}
