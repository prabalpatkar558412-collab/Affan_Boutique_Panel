import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { allowed, type Role } from './domain';
import { environment } from './connection';
export const configured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
export async function backend() {
  if (!configured()) throw new Error('Connect Supabase to enable this operation. See Setup.');
  const jar = await cookies();
  const env = environment()!;
  return createServerClient(env.url, env.key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          /* Proxy refreshes cookies before Server Component rendering. */
        }
      },
    },
  });
}
export async function identity() {
  const db = await backend();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) return null;
  const { data } = await db
    .from('admin_users')
    .select('*')
    .eq('id', user.id)
    .eq('active', true)
    .maybeSingle();
  return data
    ? { id: user.id, email: user.email, role: data.role as Role, name: data.name as string }
    : null;
}
export async function authorize(resource: string) {
  const user = await identity();
  if (!user) throw new Error('Unauthorized');
  if (!allowed(user.role, resource)) throw new Error('Forbidden');
  return { db: await backend(), user };
}
