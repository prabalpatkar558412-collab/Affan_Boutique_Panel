import { z } from 'zod';
import { products,categories } from '../data/catalog.ts';
import { filterProducts } from '../utils/commerce.ts';
import { relatedProducts,validReviews } from '../utils/product-details.ts';
import type { CatalogFilters,Product,Category } from '../types/catalog.ts';
import { remote,remoteMode } from './remote.ts';
const productShape=z.object({id:z.string(),name:z.string(),status:z.literal('active'),priceMinor:z.number().int().nonnegative().safe(),variants:z.array(z.object({size:z.string(),colour:z.string(),stock:z.number().int().nonnegative()}).passthrough()),images:z.array(z.object({url:z.url().refine(v=>v.startsWith('https://'))}).passthrough())}).passthrough();
async function all():Promise<Product[]>{if(!remoteMode)return products;return z.array(productShape).parse(await remote.rpc('storefront_catalog')) as unknown as Product[];}
export const catalogService={
 async list(filters:CatalogFilters={}){return filterProducts(await all(),filters);},
 async get(id:string){return (await all()).find(p=>p.id===id&&p.status==='active')??null;},
 async byIds(ids:string[]){const selected=new Set(ids);return (await all()).filter(p=>selected.has(p.id)&&p.status==='active');},
 async related(id:string){const catalogue=await all();const p=catalogue.find(p=>p.id===id);return p?relatedProducts(catalogue,p):[];},
 async reviews(id:string){const p=(await all()).find(p=>p.id===id);return validReviews(p?.reviews??[]).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));},
 async categories():Promise<Category[]>{if(!remoteMode)return categories;const content=await remote.rpc('storefront_content') as {categories:Category[]};return content.categories;},
};
