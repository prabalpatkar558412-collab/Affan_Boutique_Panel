import { NextRequest, NextResponse } from 'next/server';
import { backend, identity } from '@/lib/supabase';
import { getAppBaseUrl, isAllowedAppOrigin } from '@/lib/origin';
import { z } from 'zod';
export async function POST(req: NextRequest) {
  try {
    if (!isAllowedAppOrigin(req))
      return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
    const input = await req.json();
    const db = await backend();
    if (input.action === 'logout') {
      await db.auth.signOut();
      return NextResponse.json({ ok: true });
    }
    if (input.action === 'reset') {
      const email = z.email().parse(input.email);
      const appBaseUrl = getAppBaseUrl(req);
      if (!appBaseUrl)
        return NextResponse.json({ error: 'Password reset is not configured.' }, { status: 500 });
      const { error } = await db.auth.resetPasswordForEmail(email, {
        redirectTo: `${appBaseUrl}/auth/confirm`,
      });
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }
    if (input.action === 'password') {
      const {
        data: { user },
      } = await db.auth.getUser();
      if (!user) throw new Error('Unauthorized');
      const password = z.string().min(12).max(128).parse(input.password);
      const { error } = await db.auth.updateUser({ password });
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }
    const credentials = z
      .object({ email: z.email(), password: z.string().min(1).max(128) })
      .parse(input);
    const { error } = await db.auth.signInWithPassword(credentials);
    if (error)
      return NextResponse.json({ error: 'Email or password is incorrect.' }, { status: 401 });
    const admin = await identity();
    if (!admin) {
      await db.auth.signOut();
      return NextResponse.json(
        { error: 'This account does not have administrator access.' },
        { status: 403 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Authentication failed' },
      { status: 400 },
    );
  }
}
