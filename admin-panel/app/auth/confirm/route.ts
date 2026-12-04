import { NextRequest, NextResponse } from 'next/server';
import { getAppBaseUrl } from '@/lib/origin';
import { backend } from '@/lib/supabase';
export async function GET(req: NextRequest) {
  const appBaseUrl = getAppBaseUrl(req);
  if (!appBaseUrl)
    return NextResponse.json({ error: 'Authentication redirect is not configured.' }, { status: 500 });
  const db = await backend();
  const code = req.nextUrl.searchParams.get('code');
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/login?reset=1', appBaseUrl));
  }
  return NextResponse.redirect(new URL('/login?error=expired', appBaseUrl));
}
