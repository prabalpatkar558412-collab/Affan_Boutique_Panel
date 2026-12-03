import { NextResponse } from 'next/server';
import { connectionStatus } from '@/lib/connection';
export async function GET() {
  const status = await connectionStatus();
  return NextResponse.json(status, {
    status: status.verified ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
