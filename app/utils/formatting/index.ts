// formats a price as a whole number with locale commas
// e.g. 97234.5 → "97,235"
export function formatPrice(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

// formats a coin quantity to 4 decimal places
// e.g. 12.34567 → "12.3457"
export function formatQty(value: number): string {
  return value.toFixed(4);
}

// formats a USD value as a rounded whole number with locale commas
// e.g. 1700432.8 → "1,700,433"
export function formatUsd(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

// formats a trade timestamp as HH:MM:SS in 24-hour format
// e.g. 1710532800000 → "14:00:00"
export function formatTradeTime(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
