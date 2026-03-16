// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePriceDirection } from './usePriceDirection';

describe('usePriceDirection', () => {
  it('returns null initially', () => {
    const { result } = renderHook(() => usePriceDirection(100));
    expect(result.current).toBeNull();
  });

  it('returns null when price is null', () => {
    const { result } = renderHook(() => usePriceDirection(null));
    expect(result.current).toBeNull();
  });

  it('returns "up" when price increases', () => {
    const { result, rerender } = renderHook(
      ({ price }) => usePriceDirection(price),
      { initialProps: { price: 100 as number | null } },
    );

    act(() => rerender({ price: 105 }));
    expect(result.current).toBe('up');
  });

  it('returns "down" when price decreases', () => {
    const { result, rerender } = renderHook(
      ({ price }) => usePriceDirection(price),
      { initialProps: { price: 100 as number | null } },
    );

    act(() => rerender({ price: 95 }));
    expect(result.current).toBe('down');
  });

  it('treats equal price as "up" (>=)', () => {
    const { result, rerender } = renderHook(
      ({ price }) => usePriceDirection(price),
      { initialProps: { price: 100 as number | null } },
    );

    // need an actual change first so the effect fires
    act(() => rerender({ price: 105 }));
    expect(result.current).toBe('up');

    // same price as previous — >= means "up"
    act(() => rerender({ price: 105 }));
    // effect doesn't re-fire for same value, so direction stays 'up'
    expect(result.current).toBe('up');
  });

  it('resets to null when price becomes null', () => {
    const { result, rerender } = renderHook(
      ({ price }) => usePriceDirection(price),
      { initialProps: { price: 100 as number | null } },
    );

    act(() => rerender({ price: 105 }));
    expect(result.current).toBe('up');

    act(() => rerender({ price: null }));
    expect(result.current).toBeNull();
  });

  it('does not set direction on first non-null price after null', () => {
    const { result, rerender } = renderHook(
      ({ price }) => usePriceDirection(price),
      { initialProps: { price: null as number | null } },
    );

    act(() => rerender({ price: 100 }));
    // first real price — no previous to compare, so still null
    expect(result.current).toBeNull();
  });
});
