import { redirect } from 'next/navigation';
import { identity } from '@/lib/supabase';
import { connectionStatus } from '@/lib/connection';
import { Shell } from '@/components/shell';
export const dynamic = 'force-dynamic';
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const status = await connectionStatus();
  const user = status.verified ? await identity() : null;
  if (status.verified && !user) redirect('/login');
  return (
    <Shell connection={status} user={user}>
      {children}
    </Shell>
  );
}
