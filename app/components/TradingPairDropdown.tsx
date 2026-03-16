'use client';

import cx from 'classnames';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

const PAIRS = [
  { coin: 'BTC', icon: '/images/btc.svg' },
  { coin: 'ETH', icon: '/images/eth.svg' },
] as const;

type PairSelectorProps = {
  value: string;
  onChange: (pair: string) => void;
};

function CoinIcon({ coin, icon, size = 'md' }: { coin: string; icon: string; size?: 'sm' | 'md' }) {
  const px = size === 'md' ? 24 : 20;
  return <Image src={icon} alt={coin} width={px} height={px} />;
}

export function TradingPairDropdown({ value, onChange }: PairSelectorProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = PAIRS.find(p => p.coin === value) ?? PAIRS[0];

  // close dropdown on outside click
  useEffect(() => {
    if (!open) {
      return;
    }
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2.5 px-3 py-1.5 transition-colors hover:bg-white/[0.04]"
      >
        <CoinIcon coin={current.coin} icon={current.icon} />
        <div className="flex flex-col">
          <span className="text-sm font-semibold leading-tight text-white">
            {current.coin}
            -USDC
          </span>
          <span className="text-[10px] leading-tight text-ob-secondary">Perpetual</span>
        </div>
        <svg
          className={cx('size-3.5 text-ob-secondary transition-transform duration-150', { 'rotate-180': open })}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
        <span className="rounded bg-ob-green/20 px-1.5 py-0.5 text-[10px] font-semibold text-ob-green">40x</span>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 top-full z-50 mt-0.5 min-w-full overflow-hidden rounded-md border border-ob-border bg-ob-bg shadow-lg shadow-black/40">
          {PAIRS.map(p => (
            <button
              key={p.coin}
              type="button"
              onClick={() => {
                onChange(p.coin);
                setOpen(false);
              }}
              className={cx(
                'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-white/[0.06]',
                p.coin === value ? 'text-white' : 'text-ob-secondary',
              )}
            >
              <CoinIcon coin={p.coin} icon={p.icon} size="sm" />
              <span className="font-medium">
                {p.coin}
                -USDC
              </span>
              {p.coin === value && (
                <svg className="ml-auto size-3.5 text-ob-green" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
