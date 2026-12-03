import { demoEnabled, demoRecords } from '@/lib/demo';
import { identity, backend } from '@/lib/supabase';
import { connectionStatus } from '@/lib/connection';
import { readAll } from '@/lib/queries';
import { allowed, type RecordRow } from '@/lib/domain';
import { Dashboard } from '@/components/dashboard';
export default async function Page() {
  const connected = (await connectionStatus()).verified;
  const demo = demoEnabled(process.env) && !connected;
  const result: Record<string, RecordRow[]> = {};
  if (demo) Object.assign(result, demoRecords());
  let error = '';
  if (connected) {
    const user = await identity();
    const db = await backend();
    for (const table of ['orders', 'products', 'customers', 'inventory', 'activity'])
      if (user && allowed(user.role, table)) {
        try {
          result[table] = await readAll(db, table);
        } catch (e) {
          error = e instanceof Error ? e.message : 'Could not load dashboard.';
        }
      }
  }
  return (
    <Dashboard
      connected={(connected || demo) && !error}
      demo={demo}
      refreshedAt={connected && !error ? new Date().toISOString() : undefined}
      access={Object.keys(result)}
      orders={result.orders || []}
      products={result.products || []}
      customers={result.customers || []}
      inventory={result.inventory || []}
      activity={result.activity || []}
      error={error}
    />
  );
}
