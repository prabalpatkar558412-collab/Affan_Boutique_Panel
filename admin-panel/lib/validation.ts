import { z } from 'zod';
import type { Resource } from './resources';
export function schemaFor(resource: Resource) {
  const fields: Record<string, z.ZodType> = {};
  for (const f of resource.fields) {
    let s: z.ZodType;
    if (f.type === 'number') {
      let n = z
        .number()
        .int()
        .min(f.min ?? 0)
        .max(f.max ?? Number.MAX_SAFE_INTEGER);
      if (f.key.includes('duration'))
        n = z
          .number()
          .min(f.min ?? 0.5)
          .max(f.max ?? 10);
      s = f.required ? n : n.optional();
    } else if (f.type === 'checkbox') s = z.boolean().optional();
    else if (f.type === 'json')
      s = z.union([z.array(z.unknown()), z.record(z.string(), z.unknown())]).optional();
    else if (f.type === 'select') {
      const e = z.enum(f.options as [string, ...string[]]);
      s = f.required ? e : e.optional();
    } else {
      let t = z
        .string()
        .trim()
        .max(f.type === 'textarea' ? 20000 : 2000);
      if (f.required) t = t.min(1, `${f.label} is required`);
      if (f.type === 'color') t = t.regex(/^#[a-fA-F0-9]{6}$/);
      s = f.required ? t : t.optional();
    }
    fields[f.key] = s;
  }
  return z
    .object(fields)
    .strict()
    .superRefine((d, ctx) => {
      if (
        resource.key === 'products' &&
        typeof d.sale_price_minor === 'number' &&
        Number(d.sale_price_minor) > Number(d.price_minor)
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Sale price cannot exceed regular price.',
          path: ['sale_price_minor'],
        });
      if (resource.key === 'coupons' && d.type === 'percentage' && Number(d.value) > 100)
        ctx.addIssue({
          code: 'custom',
          message: 'Percentage must be at most 100.',
          path: ['value'],
        });
      if (d.starts_at && d.expires_at && String(d.starts_at) > String(d.expires_at))
        ctx.addIssue({
          code: 'custom',
          message: 'Expiry must follow start date.',
          path: ['expires_at'],
        });
      for (const key of ['image', 'url'])
        if (d[key] && !/^https:\/\//.test(String(d[key])))
          ctx.addIssue({ code: 'custom', message: 'Use an HTTPS image URL.', path: [key] });
      if (
        d.destination &&
        !/^\/(shop|product|categories|collections)([/?]|$)/.test(String(d.destination))
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Use a supported internal app destination.',
          path: ['destination'],
        });
      if (
        d.images &&
        (!Array.isArray(d.images) ||
          d.images.some((v) => typeof v !== 'string' || !/^https:\/\//.test(v)))
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Gallery must contain HTTPS image URLs.',
          path: ['images'],
        });
      if (d.user_id && !z.uuid().safeParse(d.user_id).success)
        ctx.addIssue({
          code: 'custom',
          message: 'Enter a valid Auth user UUID.',
          path: ['user_id'],
        });
      for (const field of resource.fields) {
        const value = d[field.key];
        if (
          field.key.endsWith('_ids') &&
          value !== undefined &&
          (!Array.isArray(value) || value.some((id) => !z.uuid().safeParse(id).success))
        )
          ctx.addIssue({
            code: 'custom',
            message: 'Enter an array of valid UUIDs.',
            path: [field.key],
          });
        if (['email'].includes(field.key) && value && !z.email().safeParse(value).success)
          ctx.addIssue({
            code: 'custom',
            message: 'Enter a valid email address.',
            path: [field.key],
          });
        if (field.type === 'date' && value && !z.iso.date().safeParse(value).success)
          ctx.addIssue({ code: 'custom', message: 'Enter a valid date.', path: [field.key] });
      }
    });
}
