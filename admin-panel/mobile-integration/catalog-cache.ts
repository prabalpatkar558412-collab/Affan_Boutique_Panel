import { z } from 'zod';
import { products } from '../data/catalog.ts';
import type { Product,CartLine } from '../types/catalog.ts';
let live:Product[]=[];
export const getCatalog=()=>process.env.EXPO_PUBLIC_DATA_MODE==='supabase'?live:products;
export function cacheCatalog(value:Product[]){live=value;}
export function restoreRemoteCart(value:unknown):CartLine[]{const shape=z.array(z.object({productId:z.string().min(1),size:z.enum(['XS','S','M','L','XL','Unstitched']),colour:z.string().min(1),quantity:z.number().int().min(1).max(1000)}));const result=shape.safeParse(value);return result.success?result.data:[];}
