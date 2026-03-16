// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Channel, TradeSide, WsSide } from '../../constants';
import { useTrades } from './useTrades';

// capture the handler passed to subscribe so we can simulate WS messages
let capturedHandler: ((data: unknown) => void) | null = null;
const mockUnsubscribe = vi.fn();

vi.mock('../../utils', () => ({
  formatPrice: (v: number) => v.toLocaleString('en-US'),
  formatTradeTime: (ms: number) => new Date(ms).toISOString(),
  WsConnection: {
    getInstance: () => ({
      subscribe: (_sub: unknown, handler: (data: unknown) => void) => {
        capturedHandler = handler;
        return mockUnsubscribe;
      },
    }),
  },
}));

beforeEach(() => {
  capturedHandler = null;
  mockUnsubscribe.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeTrade(overrides: Partial<{ px: string; sz: string; side: string; time: number; tid: number }> = {}) {
  return {
    coin: 'BTC',
    side: WsSide.Buy,
    px: '100000',
    sz: '1.5',
    time: Date.now(),
    tid: Math.floor(Math.random() * 100000),
    ...overrides,
  };
}

function sendTrades(trades: ReturnType<typeof makeTrade>[]) {
  act(() => {
    capturedHandler?.({ channel: Channel.Trades, data: trades });
  });
}

describe('useTrades', () => {
  it('returns empty array initially', () => {
    const { result } = renderHook(() => useTrades('BTC'));
    expect(result.current).toEqual([]);
  });

  it('subscribes to the trades channel', () => {
    renderHook(() => useTrades('BTC'));
    expect(capturedHandler).not.toBeNull();
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderHook(() => useTrades('BTC'));
    unmount();
    expect(mockUnsubscribe).toHaveBeenCalledOnce();
  });

  it('parses incoming trades', () => {
    const { result } = renderHook(() => useTrades('BTC'));
    sendTrades([makeTrade({ px: '99500', sz: '2.0', side: WsSide.Sell, tid: 1 })]);

    expect(result.current).toHaveLength(1);
    expect(result.current[0]!.price).toBe(99500);
    expect(result.current[0]!.size).toBe(2.0);
    expect(result.current[0]!.side).toBe(TradeSide.Sell);
  });

  it('maps buy/sell sides correctly', () => {
    const { result } = renderHook(() => useTrades('BTC'));
    sendTrades([
      makeTrade({ side: WsSide.Buy, tid: 1 }),
      makeTrade({ side: WsSide.Sell, tid: 2 }),
    ]);

    // trades are reversed (newest first), so sell comes first
    expect(result.current[0]!.side).toBe(TradeSide.Sell);
    expect(result.current[1]!.side).toBe(TradeSide.Buy);
  });

  it('accumulates trades across multiple messages', () => {
    const { result } = renderHook(() => useTrades('BTC'));
    sendTrades([makeTrade({ tid: 1 })]);
    sendTrades([makeTrade({ tid: 2 })]);

    expect(result.current).toHaveLength(2);
  });

  it('caps displayed trades at DISPLAY_TRADES (50)', () => {
    const { result } = renderHook(() => useTrades('BTC'));

    // send 60 trades in one batch
    const batch = Array.from({ length: 60 }, (_, i) => makeTrade({ tid: i }));
    sendTrades(batch);

    expect(result.current).toHaveLength(50);
  });

  it('computes barPct using log scale', () => {
    const { result } = renderHook(() => useTrades('BTC'));

    // first trade sets the logMax, so its barPct should be 100
    sendTrades([makeTrade({ sz: '10.0', tid: 1 })]);
    expect(result.current[0]!.barPct).toBe(100);

    // smaller trade should have barPct < 100
    sendTrades([makeTrade({ sz: '1.0', tid: 2 })]);
    expect(result.current[0]!.barPct).toBeLessThan(100);
    expect(result.current[0]!.barPct).toBeGreaterThan(0);
  });

  it('ignores messages from wrong channel', () => {
    const { result } = renderHook(() => useTrades('BTC'));

    act(() => {
      capturedHandler?.({ channel: Channel.L2Book, data: { coin: 'BTC' } });
    });

    expect(result.current).toEqual([]);
  });

  it('resets trades on coin change', () => {
    const { result, rerender } = renderHook(
      ({ coin }) => useTrades(coin),
      { initialProps: { coin: 'BTC' } },
    );

    sendTrades([makeTrade({ tid: 1 })]);
    expect(result.current).toHaveLength(1);

    act(() => rerender({ coin: 'ETH' }));
    expect(result.current).toEqual([]);
  });
});
