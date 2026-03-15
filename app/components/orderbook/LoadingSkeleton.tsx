'use client';

const LoadingSkeletonRow = ({ side, index }: { side: 'ask' | 'bid'; index: number }) => {
  // Vary widths to look organic — price wider, amount/total narrower and random-ish
  const priceW = 48 + (index * 7) % 20;
  const amountW = 28 + (index * 13) % 30;
  const totalW = 32 + (index * 11) % 28;
  // Depth bar width grows outward from spread
  const depthW = 8 + index * 5 + (index * 3) % 7;
  const barColor = side === 'bid' ? 'bg-ob-green/[0.07]' : 'bg-ob-red/[0.07]';

  return (
    <div className="relative flex items-center px-3 py-[3px]">
      <div
        className={`absolute inset-y-0 right-0 ${barColor}`}
        style={{ width: `${Math.min(depthW, 70)}%` }}
      />
      <span className="relative z-10 flex-1">
        <div className="h-3.5 animate-pulse rounded-sm bg-white/[0.06]" style={{ width: `${priceW}%` }} />
      </span>
      <span className="relative z-10 flex flex-1 justify-end">
        <div className="h-3.5 animate-pulse rounded-sm bg-white/[0.06]" style={{ width: `${amountW}%` }} />
      </span>
      <span className="relative z-10 flex flex-1 justify-end">
        <div className="h-3.5 animate-pulse rounded-sm bg-white/[0.06]" style={{ width: `${totalW}%` }} />
      </span>
    </div>
  );
};

const SkeletonSpread = () => {
  return (
    <div className="flex items-center justify-between border-y border-ob-border/80 bg-white/[0.01] px-3 py-2">
      <div className="h-5 w-28 animate-pulse rounded-sm bg-white/[0.06]" />
      <div className="h-3.5 w-20 animate-pulse rounded-sm bg-white/[0.06]" />
    </div>
  );
};

export function LoadingSkeleton() {
  const SKELETON_ROWS = 50;
  const rows = Array.from({ length: SKELETON_ROWS }, (_, i) => i);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Toolbar skeleton */}
      <div className="flex h-9 items-center gap-1 px-2">
        <div className="h-5 w-32 animate-pulse rounded border border-ob-border/50 bg-white/[0.03]" />
        <div className="flex-1" />
        <div className="h-5 w-20 animate-pulse rounded border border-ob-border/50 bg-white/[0.03]" />
      </div>

      {/* Column headers skeleton */}
      <div className="flex items-center px-3 py-1">
        <span className="flex-1"><div className="h-3 w-16 animate-pulse rounded-sm bg-white/[0.06]" /></span>
        <span className="flex flex-1 justify-end"><div className="h-3 w-14 animate-pulse rounded-sm bg-white/[0.06]" /></span>
        <span className="flex flex-1 justify-end"><div className="h-3 w-12 animate-pulse rounded-sm bg-white/[0.06]" /></span>
      </div>

      {/* Ask rows */}
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-0.5 overflow-hidden">
        {rows.map(i => (
          <LoadingSkeletonRow key={i} side="ask" index={SKELETON_ROWS - 1 - i} />
        ))}
      </div>

      <SkeletonSpread />

      {/* Bid rows */}
      <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
        {rows.map(i => (
          <LoadingSkeletonRow key={i} side="bid" index={i} />
        ))}
      </div>
    </div>
  );
}
