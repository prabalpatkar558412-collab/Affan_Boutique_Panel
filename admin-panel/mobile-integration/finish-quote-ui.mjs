import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const mobile=resolve(import.meta.dirname,'../../../mobile');
const checkout=resolve(mobile,'src/app/checkout.tsx');let text=await readFile(checkout,'utf8');text=text.replace("(coupon ? couponError(coupon, totals.subtotal) : '')", "(!remoteMode&&coupon ? couponError(coupon, totals.subtotal) : '')");text=text.replace("      } catch {\n        setError(","      } catch (error) {\n        if(remoteMode&&error instanceof Error){setError(error.message);return;}\n        setError(");await writeFile(checkout,text);
console.log('Server quote failures are visible in checkout.');
