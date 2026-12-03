import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { remote,remoteMode } from './remote';
const banner=z.object({name:z.string(),heading:z.string(),description:z.string().optional(),image:z.url().refine(v=>v.startsWith('https://')),cta:z.string().optional(),destination:z.string().regex(/^\/(shop|product|categories|collections)([/?]|$)/).optional(),animation:z.boolean().optional(),duration:z.number().min(.5).max(10).optional()}).passthrough();
const splash=z.object({background:z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),rope_color:z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),hanger:z.boolean().optional(),golden_line:z.boolean().optional(),shutter:z.boolean().optional(),swing_duration:z.number().min(.5).max(5).optional(),shutter_duration:z.number().min(.5).max(5).optional(),active:z.boolean().optional()}).passthrough().nullable();
const shape=z.object({hero:z.array(banner),promotion:z.array(banner),collections:z.array(z.object({id:z.string(),title:z.string()})),sections:z.array(z.object({name:z.string(),description:z.string().optional(),section_type:z.string(),product_ids:z.array(z.string()).optional()})),splash:splash.optional(),announcements:z.array(z.object({name:z.string(),description:z.string().optional()}))});
export const contentService={async get(){return shape.parse(await remote.rpc('storefront_content'));}};
export const useStorefrontContent=()=>useQuery({queryKey:['storefront-content'],queryFn:contentService.get,enabled:remoteMode,refetchInterval:30000});
