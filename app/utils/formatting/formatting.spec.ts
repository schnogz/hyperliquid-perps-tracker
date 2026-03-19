// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { formatPrice, formatQty, formatTradeTime, formatUsd } from './index';

describe('formatPrice', () => {
  it('formats whole numbers with commas', () => {
    expect(formatPrice(97234)).toBe('97,234');
  });

  it('rounds decimals to whole numbers', () => {
    expect(formatPrice(97234.5)).toBe('97,235');
  });

  it('formats small numbers without commas', () => {
    expect(formatPrice(123)).toBe('123');
  });

  it('formats zero', () => {
    expect(formatPrice(0)).toBe('0');
  });
});

describe('formatQty', () => {
  it('formats to 4 decimal places', () => {
    expect(formatQty(12.34567)).toBe('12.3457');
  });

  it('pads with trailing zeros', () => {
    expect(formatQty(1)).toBe('1.0000');
  });

  it('rounds correctly', () => {
    expect(formatQty(0.00005)).toBe('0.0001');
  });
});

describe('formatUsd', () => {
  it('rounds and adds commas', () => {
    expect(formatUsd(1700432.8)).toBe('1,700,433');
  });

  it('rounds down correctly', () => {
    expect(formatUsd(1700432.3)).toBe('1,700,432');
  });

  it('formats zero', () => {
    expect(formatUsd(0)).toBe('0');
  });
});

describe('formatTradeTime', () => {
  it('formats timestamp as HH:MM:SS', () => {
    const result = formatTradeTime(1710532800000);
    // just verify it matches the expected 24h format pattern
    expect(result).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });

  it('pads single-digit values', () => {
    // midnight UTC
    const result = formatTradeTime(0);
    expect(result).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });
});
