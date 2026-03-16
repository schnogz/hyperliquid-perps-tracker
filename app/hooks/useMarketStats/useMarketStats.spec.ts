import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMarketStats } from './useMarketStats';

const mockResponse = [
  { universe: [{ name: 'BTC' }, { name: 'ETH' }, { name: 'SOL' }] },
  [
    { markPx: '100000', oraclePx: '99990', prevDayPx: '98000', dayNtlVlm: '5000000000', funding: '0.0001', openInterest: '50000' },
    { markPx: '3500', oraclePx: '3498', prevDayPx: '3400', dayNtlVlm: '2000000000', funding: '-0.0002', openInterest: '800000' },
    { markPx: '150', oraclePx: '149', prevDayPx: '140', dayNtlVlm: '500000000', funding: '0.00005', openInterest: '3000000' },
  ],
];

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() =>
    Promise.resolve({ json: () => Promise.resolve(mockResponse) }),
  ));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fetchMarketStats', () => {
  it('returns parsed stats for BTC', async () => {
    const stats = await fetchMarketStats('BTC');

    expect(stats).not.toBeNull();
    expect(stats!.markPx).toBe(100000);
    expect(stats!.dayChange).toBeCloseTo(2000);
    expect(stats!.dayChangePct).toBeCloseTo((2000 / 98000) * 100);
    expect(stats!.dayNtlVlm).toBe(5_000_000_000);
    // OI is in coins, converted to USD by multiplying by markPx
    expect(stats!.openInterest).toBe(50000 * 100000);
    // funding is a decimal, converted to percentage
    expect(stats!.funding).toBeCloseTo(0.01);
  });

  it('returns parsed stats for ETH', async () => {
    const stats = await fetchMarketStats('ETH');

    expect(stats).not.toBeNull();
    expect(stats!.markPx).toBe(3500);
    expect(stats!.dayChange).toBeCloseTo(100);
    // negative funding stays negative
    expect(stats!.funding).toBeCloseTo(-0.02);
  });

  it('returns null for unknown coin', async () => {
    const stats = await fetchMarketStats('DOGE');
    expect(stats).toBeNull();
  });

  it('sends correct POST request', async () => {
    await fetchMarketStats('BTC');

    expect(fetch).toHaveBeenCalledWith(
      'https://api.hyperliquid.xyz/info',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
      }),
    );
  });
});
