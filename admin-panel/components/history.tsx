'use client';
import { useEffect, useState } from 'react';
import { Button } from './ui/button';
export function History({ resource, id }: { resource: 'orders' | 'inventory'; id: string }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/records/${resource}?history=${id}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setRows(data.data);
        setError('');
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [resource, id, attempt]);
  return (
    <section className="record-history">
      <h3>{resource === 'inventory' ? 'Stock adjustment history' : 'Order status history'}</h3>
      {loading ? (
        <p role="status">Loading history…</p>
      ) : error ? (
        <p role="alert">
          {error}{' '}
          <Button
            variant="outline"
            onClick={() => {
              setLoading(true);
              setAttempt(attempt + 1);
            }}
          >
            Retry
          </Button>
        </p>
      ) : rows.length ? (
        <ul>
          {rows.map((r, i) => (
            <li key={i}>
              <strong>
                {String(r.reason || `${r.previous_status || 'Created'} → ${r.next_status}`)}
              </strong>
              {resource === 'inventory' && (
                <span>
                  {' '}
                  Adjustment: {Number(r.delta) > 0 ? '+' : ''}
                  {String(r.delta)}
                </span>
              )}
              <small>{new Date(String(r.created_at)).toLocaleString('en-PK')}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No history recorded yet.</p>
      )}
    </section>
  );
}
