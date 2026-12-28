import { Dashboard } from '@/components/dashboard/dashboard';
import { getPersonalMarket } from '@/lib/server/personal-market';
import { readSignals } from '@/lib/server/signals-file';

export const dynamic = 'force-dynamic';
export default async function Home() {
  const [initialData, initialSignals] = await Promise.all([getPersonalMarket().catch(() => null), readSignals()]);
  return <Dashboard initialData={initialData} initialSignals={initialSignals} />;
}
