import { NextRequest, NextResponse } from 'next/server';
import { authorize } from '@/lib/supabase';
import { isAllowedAppOrigin } from '@/lib/origin';
export async function POST(req: NextRequest) {
  try {
    if (!isAllowedAppOrigin(req))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { db } = await authorize('media');
    const form = await req.formData();
    const file = form.get('file');
    if (
      !(file instanceof File) ||
      file.size > 5 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    )
      throw new Error('Choose a JPEG, PNG or WebP image under 5 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp =
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    if (!(file.type === 'image/png' ? png : file.type === 'image/jpeg' ? jpg : webp))
      throw new Error('Image content does not match its file type.');
    const path = `${crypto.randomUUID()}.${file.type.split('/')[1]}`;
    const { error } = await db.storage
      .from('boutique-media')
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (error) throw error;
    const {
      data: { publicUrl },
    } = db.storage.from('boutique-media').getPublicUrl(path);
    const { error: insert } = await db
      .from('media')
      .insert({ data: { name: file.name, url: publicUrl, path, size: file.size } });
    if (insert) {
      await db.storage.from('boutique-media').remove([path]);
      throw insert;
    }
    return NextResponse.json({ url: publicUrl });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Upload failed' },
      { status: 400 },
    );
  }
}
