import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const mobile=resolve(import.meta.dirname,'../../../mobile');
const checkout=resolve(mobile,'src/app/checkout.tsx');let text=await readFile(checkout,'utf8');
text=text.replace("import { useId, useState } from 'react';","import { useId, useState } from 'react';\nimport { remote,remoteMode } from '../services/remote';\nimport { z } from 'zod';");
text=text.replace('prepareOrderDraft(values, current.cart, latest, current.coupon)','prepareOrderDraft(values, current.cart, latest, remoteMode?\'\':current.coupon)');
text=text.replace('        useBoutique.getState().setOrderDraft({ ...result.order, addressId });',`        if(remoteMode){const minor=z.number().int().nonnegative().safe();const quoted=z.object({subtotalMinor:minor,discountMinor:minor,shippingMinor:minor,totalMinor:minor}).parse(await remote.authenticatedRpc('quote_checkout',{request:{checkoutId:result.order.id,method:'cod',currency:'PKR',contact:result.order.contact,deliveryAddress:result.order.deliveryAddress,items:current.cart,couponCode:current.coupon||null,notes:result.order.notes}}));Object.assign(result.order,quoted,{couponCode:current.coupon||null});}
        useBoutique.getState().setOrderDraft({ ...result.order, addressId });`);
await writeFile(checkout,text);
const payment=resolve(mobile,'src/services/payment.ts');text=await readFile(payment,'utf8');
text=text.replace('    subtotal: order.subtotalMinor,','    subtotal: remoteMode?undefined:order.subtotalMinor,').replace('    discount: order.discountMinor,','    discount: remoteMode?undefined:order.discountMinor,').replace('    delivery: order.shippingMinor,','    delivery: remoteMode?undefined:order.shippingMinor,').replace('    total: order.totalMinor,','    total: remoteMode?undefined:order.totalMinor,');
text=text.replace('prepareOrderDraft(draft, cart, catalogue, coupon)','prepareOrderDraft(draft, cart, catalogue, remoteMode?\'\':coupon)').replace('  if (snapshot(order) !== snapshot(fresh.order))',"  if(remoteMode)fresh.order.couponCode=coupon||null;\n  if (snapshot(order) !== snapshot(fresh.order))");await writeFile(payment,text);
console.log('Checkout now obtains server quotes before payment review.');
