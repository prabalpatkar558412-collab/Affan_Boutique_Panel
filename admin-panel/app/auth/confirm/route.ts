import { NextRequest, NextResponse } from 'next/server';
import { backend } from '@/lib/supabase';
export async function GET(req: NextRequest) {
  const db = await backend();
  const code = req.nextUrl.searchParams.get('code');
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/login?reset=1', req.url));
  }
  return NextResponse.redirect(new URL('/login?error=expired', req.url));
}
