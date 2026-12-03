import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const mobile=resolve(import.meta.dirname,'../../../mobile');
const path=resolve(mobile,'src/components/hero-banner.tsx');let text=await readFile(path,'utf8');text=text.replace('const slides=configuredSlides??defaultSlides;','const slides:HeroSlide[]=configuredSlides??defaultSlides;').replace('[active, reducedMotion]','[active, reducedMotion, slides.length]');await writeFile(path,text);
const badge=resolve(mobile,'src/components/order-status.tsx');text=await readFile(badge,'utf8');text=text.replace("  confirmed: {", "  processing: {color: t.colors.primary, backgroundColor:'#E7EBF2'},\n  packed: {color:t.colors.primary,backgroundColor:'#E7EBF2'},\n  returned: {color:t.colors.danger,backgroundColor:'#F6E8E8'},\n  confirmed: {");await writeFile(badge,text);
