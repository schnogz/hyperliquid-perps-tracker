const PAIRS = [
  { coin: 'BTC', color: '#f7931a' },
  { coin: 'ETH', color: '#627eea' },
] as const;

type PairSelectorProps = {
  value: string;
  onChange: (pair: string) => void;
};

function CoinIcon({ color }: { color: string }) {
  return (
    <div
      className="flex size-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
      style={{ backgroundColor: color }}
    >
      ₿
    </div>
  );
}

export function TradingPairDropdown({ value, onChange }: PairSelectorProps) {
  const current = PAIRS.find(p => p.coin === value) ?? PAIRS[0];

  return (
    <div className="relative inline-flex shrink-0 items-center gap-2.5 px-3 py-1.5">
      <CoinIcon color={current.color} />
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="cursor-pointer appearance-none bg-transparent pr-5 text-sm font-semibold text-white outline-none"
        aria-label="Select trading pair"
      >
        {PAIRS.map(p => (
          <option key={p.coin} value={p.coin}>
            {p.coin}
            -USDC
          </option>
        ))}
      </select>
      {/* Chevron */}
      <svg
        className="pointer-events-none absolute right-12 size-3.5 text-ob-secondary"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="6 9 12 15 18 9" />
      </svg>
      {/* Leverage badge */}
      <span className="rounded bg-ob-green/20 px-2 py-0.5 text-xs font-semibold text-ob-green">
        40x
      </span>
    </div>
  );
}
