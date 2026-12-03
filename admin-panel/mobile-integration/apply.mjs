// Apply only the reviewed integration files to the existing sibling mobile app.
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const mobile=resolve(import.meta.dirname,'../../../mobile');
const updates=[];
async function update(path,edit){const full=resolve(mobile,path);const original=await readFile(full,'utf8');const next=edit(original);if(next===original)throw new Error(`Expected integration change missing: ${path}`);updates.push([full,next]);}
await update('src/app/(tabs)/index.tsx',s=>s.replace("import { useState } from 'react';","import { useState } from 'react';\nimport { remoteMode } from '../../services/remote';\nimport { RemoteHome } from '../../services/remote-home';").replace('  const allCategories =','  if (remoteMode) return <RemoteHome />;\n  const allCategories ='));
await update('src/components/hero-banner.tsx',s=>s.replace('const slides = [','const defaultSlides = [').replace('export function HeroBanner() {',"type HeroSlide={eyebrow:string;title:string;cta:string;collection:string;source:ImageSourcePropType|undefined;destination?:import('expo-router').Href};\nexport function HeroBanner({configuredSlides}:{configuredSlides?:HeroSlide[]}={}) {\n  const slides=configuredSlides??defaultSlides;").replace("params: { collection: item.collection }", "params: { collection: item.collection }").replace("router.push({ pathname: '/shop', params: { collection: item.collection } })","router.push(('destination' in item && item.destination) || { pathname: '/shop', params: { collection: item.collection } })"));
await update('src/app/(tabs)/categories.tsx',s=>s.replace("const mainCategories = mainIds.flatMap", "const mainCategories = process.env.EXPO_PUBLIC_DATA_MODE==='supabase' ? (query.data??[]) : mainIds.flatMap"));
await update('src/components/catalog.tsx',s=>s.replace('const label = categoryShortcutLabels[category.id];','const label = categoryShortcutLabels[category.id] || category.title;').replace('source={categoryMedia[category.id]}',"source={('image' in category && typeof category.image==='string')?{uri:category.image}:categoryMedia[category.id]}"));
await update('src/hooks/use-catalog.ts',s=>s.replace("queryKey: ['products', filters],", "queryKey: ['products', filters], refetchInterval:30000,").replace("queryKey: ['product', id],", "queryKey: ['product', id], refetchInterval:30000,"));
for(const [full,content] of updates)await writeFile(full,content);
for(const name of ['remote.ts','catalog.ts','content.ts','remote-home.tsx'])await copyFile(resolve(import.meta.dirname,name),resolve(mobile,'src/services',name));
await writeFile(resolve(mobile,'.env.example'),`EXPO_PUBLIC_DATA_MODE=supabase\nEXPO_PUBLIC_SUPABASE_URL=\nEXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=\n`);
console.log('Applied shared catalogue and Home CMS adapters. No splash source changes.');
