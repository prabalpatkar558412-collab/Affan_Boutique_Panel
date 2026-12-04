'use client';
import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, RotateCcw, Smartphone } from 'lucide-react';
import { schemaFor } from '@/lib/validation';
import type { Resource, Field } from '@/lib/resources';
import type { RecordRow } from '@/lib/domain';
import { mutate } from '@/services/records';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Button } from './ui/button';
export function Editor({
  resource,
  row,
  connected,
  onDone,
}: {
  resource: Resource;
  row?: RecordRow;
  connected: boolean;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [replay, setReplay] = useState(0);
  const [jsonError, setJsonError] = useState('');
  const defaults: Record<string, unknown> = {};
  for (const f of resource.fields) {
    defaults[f.key] =
      row?.data[f.key] ??
      (f.type === 'checkbox'
        ? false
        : f.type === 'number'
          ? f.required
            ? (f.min ?? 0)
            : undefined
          : f.type === 'color'
            ? f.key.includes('background') || f.key.includes('shutter')
              ? '#F8F5EE'
              : f.key === 'text_color'
                ? '#0D1B33'
                : '#C5A059'
            : f.type === 'json'
              ? []
              : f.type === 'select'
                ? f.options?.[0]
                : '');
  }
  if (resource.key === 'admin_users' && row) {
    for (const f of resource.fields) defaults[f.key] = row.data[f.key] ?? defaults[f.key];
    defaults.user_id = row.id;
  }
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, unknown>>({
    defaultValues: defaults,
    resolver: zodResolver(schemaFor(resource)) as Resolver<Record<string, unknown>>,
  });
  const values = useWatch({ control });
  const preview = ['hero_banners', 'promotional_banners', 'splash', 'homepage'].includes(
    resource.key,
  );
  async function save(data: Record<string, unknown>) {
    try {
      setJsonError('');
      await mutate(resource.key, { action: 'save', id: row?.id, version: row?.version, data });
      toast.success('Changes saved to your store.');
      router.refresh();
      onDone?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Unable to save');
    }
  }
  function field(f: Field) {
    const common = {
      id: `f-${f.key}`,
      'aria-invalid': Boolean(errors[f.key]),
      'aria-describedby': [f.hint ? `hint-${f.key}` : '', errors[f.key] ? `error-${f.key}` : ''].filter(Boolean).join(' ') || undefined,
      disabled: !connected || isSubmitting,
    };
    if (f.type === 'textarea') return <textarea rows={4} {...common} {...register(f.key)} />;
    if (f.type === 'select')
      return (
        <select {...common} {...register(f.key)}>
          {f.options?.map((o) => (
            <option key={o} value={o}>
              {o.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      );
    if (f.type === 'checkbox') return <input type="checkbox" {...common} {...register(f.key)} />;
    if (f.type === 'json')
      return (
        <textarea
          rows={4}
          {...common}
          defaultValue={JSON.stringify(defaults[f.key], null, 2)}
          onChange={(e) => {
            try {
              setValue(f.key, JSON.parse(e.target.value), { shouldValidate: true });
              setJsonError('');
            } catch {
              setJsonError(`Invalid JSON in ${f.label}.`);
            }
          }}
        />
      );
    return (
      <input
        type={
          f.type === 'number'
            ? 'number'
            : f.type === 'color'
              ? 'color'
              : f.type === 'date'
                ? 'date'
                : f.type === 'url'
                  ? 'url'
                  : 'text'
        }
        min={f.min}
        max={f.max}
        step={f.key.includes('duration') ? 0.1 : 1}
        {...common}
        {...register(
          f.key,
          f.type === 'number' ? { setValueAs: (v) => (v === '' ? undefined : Number(v)) } : {},
        )}
      />
    );
  }
  return (
    <div className={`editor-layout ${preview ? 'with-preview' : ''}`}>
      <form onSubmit={handleSubmit(save)} className="editor-form">
        <div className="form-fields">
          {resource.fields.map((f) => (
            <div
              key={f.key}
              className={`field ${f.type === 'checkbox' ? 'check-field' : ''} ${['textarea', 'json'].includes(f.type || '') ? 'full-field' : ''}`}
            >
              <label htmlFor={`f-${f.key}`}>
                {f.type === 'checkbox' && field(f)}
                {f.label}
                {f.required && <span className="required"> *</span>}
              </label>
              {f.type !== 'checkbox' && field(f)}
              {f.hint && <small id={`hint-${f.key}`}>{f.hint}</small>}
              {errors[f.key] && (
                <small id={`error-${f.key}`} role="alert" className="field-error">{String(errors[f.key]?.message)}</small>
              )}
            </div>
          ))}
        </div>
        {jsonError && (
          <p role="alert" className="field-error">
            {jsonError}
          </p>
        )}
        <div className="form-footer">
          <p>
            {connected
              ? 'Saved changes use the shared database.'
              : 'Connect Supabase to save and publish.'}
          </p>
          {onDone && <Button type="button" variant="outline" disabled={isSubmitting} onClick={onDone}>Cancel</Button>}
          <Button disabled={!connected || isSubmitting || !!jsonError} type="submit">
            <Save size={16} />
            {isSubmitting
              ? 'Saving…'
              : resource.fields.some((f) => f.key === 'status') && values.status === 'published'
                ? 'Save & publish'
                : 'Save changes'}
          </Button>
        </div>
      </form>
      {preview && (
        <aside className="preview-column">
          <div className="preview-heading">
            <span>
              <Smartphone size={16} /> Mobile preview
            </span>
            <Button variant="ghost" onClick={() => setReplay(replay + 1)}>
              <RotateCcw size={14} /> Replay
            </Button>
          </div>
          <MobilePreview key={replay} resource={resource.key} values={values} />
          <p className="preview-note">
            Browser approximation using original brand artwork. Native animation and device
            verification require mobile integration.
          </p>
        </aside>
      )}
    </div>
  );
}
export function MobilePreview({
  resource,
  values,
}: {
  resource: string;
  values: Record<string, unknown>;
}) {
  const splash = resource === 'splash';
  const background = String(values.background || '#F8F5EE');
  const duration = Number(values.duration || 3);
  return (
    <div className="phone">
      <div className="phone-island" />
      <div className="phone-status">
        <span>9:41</span>
        <span>••• ▰</span>
      </div>
      {splash ? (
        <div
          className={`splash-preview ${values.active ? 'animate' : ''} ${values.hanger ? 'hanger-enabled' : ''} ${values.golden_line ? 'line-enabled' : ''} ${values.shutter ? 'shutter-enabled' : ''}`}
          style={
            {
              background,
              '--swing-duration': `${Number(values.swing_duration) || 2}s`,
              '--shutter-duration': `${Number(values.shutter_duration) || 1}s`,
              '--shutter-color': String(values.shutter_color || background),
              '--rope-color': String(values.rope_color || '#c5a059'),
            } as React.CSSProperties
          }
        >
          <div className="preview-rope" />
          <img
            className="splash-layer hanger-layer"
            src="/brand/hanger.png"
            alt="Original Affan hanger"
          />
          <img
            className="splash-layer lettering-layer"
            src="/brand/lettering.png"
            alt="Original AFFAN BOUTIQUE lettering"
          />
          <img
            className="splash-layer gold-layer"
            src="/brand/gold.png"
            alt="Original curved golden line"
          />
          <div className="preview-shutter" />
        </div>
      ) : (
        <>
          <div className="phone-brand">
            <img src="/brand/logo.png" alt="Affan Boutique" />
          </div>
          <div
            className={`mobile-campaign ${values.animation ? 'campaign-animate' : ''}`}
            style={
              {
                background,
                color: String(values.text_color || '#0d1b33'),
                '--campaign-duration': `${duration}s`,
                '--outline': String(values.outline || '#c5a059'),
              } as React.CSSProperties
            }
          >
            <p className="eyebrow">{String(values.name || 'THE AFFAN COLLECTION')}</p>
            <div className="campaign-arch">
              <img
                src={String(values.image || '/campaign.jpeg')}
                alt="Collection preview"
                style={{ objectPosition: String(values.image_position || 'center') }}
              />
            </div>
            <h3>{String(values.heading || 'Elegance in Every Detail')}</h3>
            {Boolean(values.secondary_heading) && <h4>{String(values.secondary_heading)}</h4>}
            <p>{String(values.description || 'Timeless styles, crafted for every occasion.')}</p>
            <span className="preview-cta">{String(values.cta || 'Explore collection')}</span>
          </div>
          <div className="phone-nav">
            <span>Home</span>
            <span>Shop</span>
            <span>Wishlist</span>
            <span>Profile</span>
          </div>
        </>
      )}
      <div className="phone-homebar" />
    </div>
  );
}
