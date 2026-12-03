import 'server-only';
import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
export type ConnectionStatus = {
  configured: boolean;
  database: boolean;
  authentication: boolean;
  storage: boolean;
  verified: boolean;
  message: string;
};
export function environment() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  const parsed = new URL(url);
  if (!['https:', 'http:'].includes(parsed.protocol))
    throw new Error('SUPABASE_URL must be an HTTP or HTTPS project URL.');
  if (key.startsWith('sb_secret_'))
    throw new Error('Use the publishable or anon key, never a secret key.');
  if (key.split('.').length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
      if (payload.role === 'service_role')
        throw new Error('Service-role keys are not accepted. Use the anon key.');
    } catch (e) {
      if (e instanceof Error && e.message.includes('Service-role')) throw e;
    }
  }
  return { url, key };
}
export const connectionStatus = cache(async (): Promise<ConnectionStatus> => {
  const result: ConnectionStatus = {
    configured: false,
    database: false,
    authentication: false,
    storage: false,
    verified: false,
    message: 'Configure SUPABASE_URL, SUPABASE_ANON_KEY and APP_URL in admin-panel/.env.local.',
  };
  try {
    const env = environment();
    if (!env) return result;
    result.configured = true;
    const db = createClient(env.url, env.key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (url, options) =>
          fetch(url, { ...options, signal: AbortSignal.timeout(8000), cache: 'no-store' }),
      },
    });
    const checks = await Promise.allSettled([
      db.rpc('storefront_content').then(({ error }) => {
        if (error) throw new Error('Database schema is unavailable.');
        return true;
      }),
      fetch(`${env.url}/auth/v1/settings`, {
        headers: { apikey: env.key },
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      }).then((r) => r.ok),
      db.storage
        .from('boutique-media')
        .list('', { limit: 1 })
        .then(({ error }) => !error),
    ]);
    result.database = checks[0].status === 'fulfilled' && checks[0].value;
    result.authentication = checks[1].status === 'fulfilled' && checks[1].value;
    result.storage = checks[2].status === 'fulfilled' && checks[2].value;
    result.verified = result.database && result.authentication && result.storage;
    result.message = result.verified
      ? 'Database, authentication and media storage verified.'
      : `Connection not verified: ${[!result.database && 'database/schema', !result.authentication && 'authentication', !result.storage && 'media storage'].filter(Boolean).join(', ')}. Check the existing project configuration and reviewed migrations.`;
  } catch (e) {
    result.message = e instanceof Error ? e.message : 'Connection verification failed.';
  }
  return result;
});
