import { notFound } from 'next/navigation';
import { authorize } from '@/lib/supabase';
import { connectionStatus } from '@/lib/connection';
import { readAll } from '@/lib/queries';
import { getResource } from '@/lib/resources';
import { ResourceManager } from '@/components/resource-manager';
import { Reports } from '@/components/reports';
import type { RecordRow } from '@/lib/domain';
import { Roles } from '@/components/roles';
export default async function Page({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const connected = (await connectionStatus()).verified;
  if (resource === 'roles') return <Roles />;
  if (['reports', 'analytics'].includes(resource)) {
    let rows: RecordRow[] = [];
    let error = '';
    if (connected)
      try {
        const { db } = await authorize('orders');
        rows = await readAll(db, 'orders');
      } catch (e) {
        error = e instanceof Error ? e.message : 'Unable to load report.';
      }
    return (
      <Reports
        connected={connected && !error}
        orders={rows}
        analytics={resource === 'analytics'}
        error={error}
      />
    );
  }
  const config = getResource(resource);
  if (!config) notFound();
  let rows: RecordRow[] = [];
  let error = '';
  let count = 0;
  if (connected)
    try {
      const { db } = await authorize(resource);
      rows = await readAll(db, resource);
      count = rows.length;
    } catch (e) {
      error = e instanceof Error ? e.message : 'Unable to load records.';
    }
  return (
    <ResourceManager
      resource={config}
      rows={rows}
      connected={connected && !error}
      error={error}
      count={count}
    />
  );
}
