import { describe, expect, it } from 'vitest';
import { buildLevels, groupingToWsParams, processBook } from './useOrderbook';

describe('groupingToWsParams', () => {
  it('returns full digits for step=1', () => {
    expect(groupingToWsParams(1, 'BTC')).toEqual({ nSigFigs: 5 });
    expect(groupingToWsParams(1, 'ETH')).toEqual({ nSigFigs: 4 });
  });

  it('uses mantissa for step=5', () => {
    expect(groupingToWsParams(5, 'BTC')).toEqual({ nSigFigs: 5, mantissa: 5 });
    expect(groupingToWsParams(5, 'ETH')).toEqual({ nSigFigs: 4, mantissa: 5 });
  });

  it('reduces nSigFigs by order of magnitude', () => {
    expect(groupingToWsParams(10, 'BTC')).toEqual({ nSigFigs: 4 });
    expect(groupingToWsParams(100, 'BTC')).toEqual({ nSigFigs: 3 });
    expect(groupingToWsParams(1000, 'BTC')).toEqual({ nSigFigs: 2 });
  });

  it('clamps nSigFigs to minimum of 1', () => {
    // ETH has 4 digits, step=10000 (exp=4) → max(4-4, 1) = 1
    expect(groupingToWsParams(10000, 'ETH')).toEqual({ nSigFigs: 1 });
  });

  it('defaults to 5 digits for unknown coins', () => {
    expect(groupingToWsParams(1, 'SOL')).toEqual({ nSigFigs: 5 });
  });
});

describe('buildLevels', () => {
  it('parses raw levels with cumulative totals', () => {
    const raw = [
      { px: '100.50', sz: '1.5', n: 3 },
      { px: '100.00', sz: '2.0', n: 5 },
    ];
    const levels = buildLevels(raw);

    expect(levels).toHaveLength(2);
    expect(levels[0]!.price).toBe(100.5);
    expect(levels[0]!.size).toBe(1.5);
    expect(levels[0]!.total).toBe(1.5);
    expect(levels[0]!.count).toBe(3);
    expect(levels[1]!.total).toBe(3.5); // 1.5 + 2.0
  });

  it('computes sizeUsd and totalUsd', () => {
    const raw = [
      { px: '200.00', sz: '1.0', n: 1 },
      { px: '199.00', sz: '2.0', n: 2 },
    ];
    const levels = buildLevels(raw);

    expect(levels[0]!.sizeUsd).toBe(200);
    expect(levels[0]!.totalUsd).toBe(200);
    expect(levels[1]!.sizeUsd).toBe(398);
    expect(levels[1]!.totalUsd).toBe(598); // 200 + 398
  });

  it('caps at MAX_BOOK_ROWS', () => {
    const raw = Array.from({ length: 100 }, (_, i) => ({
      px: String(100 + i),
      sz: '1.0',
      n: 1,
    }));
    const levels = buildLevels(raw);
    expect(levels.length).toBeLessThanOrEqual(50);
  });

  it('handles empty input', () => {
    expect(buildLevels([])).toEqual([]);
  });
});

describe('processBook', () => {
  it('computes spread from best bid and ask', () => {
    const data = {
      coin: 'BTC',
      levels: [
        [{ px: '100.00', sz: '1.0', n: 1 }], // bids
        [{ px: '101.00', sz: '1.0', n: 1 }], // asks
      ] as [{ px: string; sz: string; n: number }[], { px: string; sz: string; n: number }[]],
      time: 123,
    };
    const result = processBook(data);

    expect(result.spread).toBeCloseTo(1.0);
    expect(result.spreadPct).toBeCloseTo((1 / 101) * 100);
    expect(result.time).toBe(123);
  });

  it('reverses asks so index 0 is highest price', () => {
    const data = {
      coin: 'BTC',
      levels: [
        [{ px: '100.00', sz: '1.0', n: 1 }],
        [
          { px: '101.00', sz: '1.0', n: 1 },
          { px: '102.00', sz: '1.0', n: 1 },
          { px: '103.00', sz: '1.0', n: 1 },
        ],
      ] as [{ px: string; sz: string; n: number }[], { px: string; sz: string; n: number }[]],
      time: 0,
    };
    const result = processBook(data);

    expect(result.asks[0]!.price).toBe(103);
    expect(result.asks[2]!.price).toBe(101);
  });

  it('handles empty levels', () => {
    const data = {
      coin: 'BTC',
      levels: [[], []] as [{ px: string; sz: string; n: number }[], { px: string; sz: string; n: number }[]],
      time: 0,
    };
    const result = processBook(data);

    expect(result.bids).toEqual([]);
    expect(result.asks).toEqual([]);
    expect(result.spread).toBe(0);
    expect(result.spreadPct).toBe(0);
  });
});
