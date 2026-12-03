import { NextRequest, NextResponse } from 'next/server';
import { authorize } from '@/lib/supabase';
import { getResource } from '@/lib/resources';
import { schemaFor } from '@/lib/validation';
import { z } from 'zod';
import { normalizeRow } from '@/lib/queries';
type Context = { params: Promise<{ resource: string }> };
function failure(e: unknown) {
  const message = e instanceof Error ? e.message : 'Operation failed';
  return NextResponse.json(
    { error: message },
    { status: message === 'Unauthorized' ? 401 : message === 'Forbidden' ? 403 : 400 },
  );
}
export async function GET(req: NextRequest, ctx: Context) {
  try {
    const { resource } = await ctx.params;
    if (!getResource(resource))
      return NextResponse.json({ error: 'Unknown resource' }, { status: 404 });
    const { db } = await authorize(resource);
    const history = req.nextUrl.searchParams.get('history');
    if (history) {
      z.uuid().parse(history);
      if (!['orders', 'inventory'].includes(resource)) throw new Error('Unsupported history');
      const { data, error } = await db
        .from(resource === 'orders' ? 'order_status_history' : 'stock_adjustments')
        .select('*')
        .eq(resource === 'orders' ? 'order_id' : 'variant_id', history)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return NextResponse.json({ data }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const page = Math.max(0, Number(req.nextUrl.searchParams.get('page')) || 0);
    const { data, error, count } = await db
      .from(resource)
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(page * 100, page * 100 + 99);
    if (error) throw new Error(error.message);
    return NextResponse.json(
      { data: data?.map((r) => normalizeRow(resource, r)), count },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: NextRequest, ctx: Context) {
  try {
    if (req.headers.get('origin') !== new URL(req.url).origin) throw new Error('Forbidden');
    const { resource } = await ctx.params;
    const config = getResource(resource);
    if (!config) throw new Error('Unknown resource');
    const { db } = await authorize(resource);
    const input = z
      .object({
        action: z.enum(['save', 'delete', 'transition', 'adjust', 'reorder', 'collect_cod']),
        id: z.uuid().optional(),
        version: z.number().int().optional(),
        data: z.unknown().optional(),
        status: z.string().optional(),
        delta: z.number().int().optional(),
        reason: z.string().max(500).optional(),
        ids: z.array(z.uuid()).max(100).optional(),
      })
      .parse(await req.json());
    if (input.action === 'collect_cod' && resource === 'orders') {
      const { error } = await db.rpc('record_cod_received', {
        order_id: input.id,
        expected_version: input.version,
      });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    if (input.action === 'transition' && resource === 'orders') {
      const { error } = await db.rpc('transition_order', {
        order_id: input.id,
        next_status: input.status,
        expected_version: input.version,
      });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    if (input.action === 'adjust' && resource === 'inventory') {
      if (!input.reason?.trim() || !input.delta)
        throw new Error('A nonzero adjustment and reason are required.');
      const { error } = await db.rpc('adjust_stock', {
        variant_id: input.id,
        delta: input.delta,
        reason: input.reason,
        expected_version: input.version,
      });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    if (config.readOnly)
      throw new Error('This resource is managed by its verified backend workflow.');
    if (input.action === 'delete') {
      if (!input.id) throw new Error('Missing ID');
      if (!input.version) throw new Error('Record version is required. Refresh first.');
      const { error } = await db
        .from(resource)
        .delete()
        .eq('id', input.id)
        .eq('version', input.version)
        .select()
        .single();
      if (error) throw new Error('Delete failed. Record may have changed or be referenced.');
    } else if (input.action === 'save') {
      const data = schemaFor(config).parse(input.data);
      if (resource === 'inventory' && input.id)
        throw new Error('Use Adjust stock to maintain the inventory audit trail.');
      if (resource === 'admin_users') {
        if (input.id && input.id !== data.user_id)
          throw new Error('The existing administrator UUID cannot be changed.');
        const { error } = await db.from(resource).upsert({
          id: data.user_id,
          name: data.name,
          role: data.role,
          active: data.active ?? false,
        });
        if (error) throw new Error(error.message);
      } else if (input.id) {
        if (!input.version) throw new Error('Record version is required. Refresh first.');
        const { error } = await db
          .from(resource)
          .update({ data, version: (input.version ?? 0) + 1 })
          .eq('id', input.id)
          .eq('version', input.version)
          .select()
          .single();
        if (error) throw new Error('Save failed. Refresh to check for concurrent changes.');
      } else {
        const { error } = await db.from(resource).insert({ data });
        if (error) throw new Error(error.message);
      }
    } else throw new Error('Unsupported action');
    return NextResponse.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
