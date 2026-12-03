'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, Check, TriangleAlert } from 'lucide-react';
import type { ConnectionStatus } from '@/lib/connection';
import { Button } from './ui/button';
export function ConnectionCheck({ initial }: { initial: ConnectionStatus }) {
  const [status, setStatus] = useState(initial),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  async function check() {
    setBusy(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      setStatus(await res.json());
      router.refresh();
    } catch {
      setStatus({
        ...initial,
        verified: false,
        message: 'Unable to reach the admin server. Try again.',
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="connection-check">
      <div className={status.verified ? 'info-banner' : 'error-banner'} role="status">
        {status.message}
      </div>
      <div className="health-checks">
        {(['database', 'authentication', 'storage'] as const).map((k) => (
          <span key={k}>
            {status[k] ? <Check size={16} /> : <TriangleAlert size={16} />} {k}:{' '}
            {status[k] ? 'verified' : 'not verified'}
          </span>
        ))}
      </div>
      <Button onClick={check} disabled={busy} variant="outline">
        <RefreshCw size={16} />
        {busy ? 'Checking…' : 'Verify connection again'}
      </Button>
    </div>
  );
}
