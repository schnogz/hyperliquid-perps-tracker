/** Price with locale commas (e.g. "97,234") */
export function formatPrice(value: number): string {
  return value.toLocaleString();
}

/** Price with up to 2 decimal places (e.g. "97,234.50") */
export function formatPriceAvg(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/** Coin quantity (e.g. "12.3456") */
export function formatQty(value: number): string {
  return value.toFixed(4);
}

/** USD whole number with commas (e.g. "1,700,000") */
export function formatUsd(value: number): string {
  return Math.round(value).toLocaleString();
}
