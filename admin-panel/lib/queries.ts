import type { SupabaseClient } from '@supabase/supabase-js';
import type { RecordRow } from './domain';
export function normalizeRow(resource: string, row: Record<string, unknown>): RecordRow {
  return ['admin_users', 'activity'].includes(resource)
    ? {
        id: String(row.id),
        data: { ...row },
        version: Number(row.version || 1),
        created_at: String(row.created_at),
        updated_at: String(row.updated_at || row.created_at),
      }
    : (row as unknown as RecordRow);
}
// Supabase defaults to 1,000 rows. Page explicitly so totals and exports never silently truncate.
export async function readAll(db: SupabaseClient, resource: string): Promise<RecordRow[]> {
  const rows: RecordRow[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await db
      .from(resource)
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + size - 1);
    if (error) throw new Error(`Could not load ${resource}: ${error.message}`);
    rows.push(...(data || []).map((r) => normalizeRow(resource, r)));
    if (!data || data.length < size) break;
  }
  return rows;
}
