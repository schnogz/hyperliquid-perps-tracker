import { Dashboard } from '@/app/components/Dashboard';
import { fetchMarketStats } from '@/app/hooks/useMarketStats/fetchMarketStats';

// fetch fresh market data on every request, not at build time
export const dynamic = 'force-dynamic';

// Server component: prefetches BTC market stats so the header
// renders with real data on first paint instead of a loading state.
export default async function Page() {
  const initialMarketStats = await fetchMarketStats('BTC');
  return <Dashboard initialMarketStats={initialMarketStats} />;
}
