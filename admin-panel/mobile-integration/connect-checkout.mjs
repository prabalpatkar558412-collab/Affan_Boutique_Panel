import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const mobile=resolve(import.meta.dirname,'../../../mobile');
const pending=[];
async function edit(path,fn){const full=resolve(mobile,path);const before=await readFile(full,'utf8');const after=fn(before);if(after===before)throw new Error('Expected code missing in '+path);pending.push([full,after]);}
await edit('src/services/payment.ts',s=>s.replace("import { z } from 'zod';","import { z } from 'zod';\nimport { remote, remoteMode } from './remote.ts';").replace('export const paymentService = createPaymentService();',`export const paymentService = createPaymentService(remoteMode?{
 submit:request=>remote.authenticatedRpc('create_checkout',{request}),
 status:checkoutId=>remote.authenticatedRpc('checkout_status',{checkout_id:checkoutId}),
}:undefined);`));
await edit('src/services/orders.ts',s=>s.replace("import { z } from 'zod';","import { z } from 'zod';\nimport { remote, remoteMode } from './remote.ts';").replace('export const orderHistoryService = createOrderHistoryService();',`export const orderHistoryService = createOrderHistoryService(remoteMode?{
 updates:ids=>remote.authenticatedRpc('customer_order_updates',{ids}),
 cancel:request=>remote.authenticatedRpc('customer_cancel_order',{order_id:request.orderId,expected_updated_at:request.expectedUpdatedAt}),
}:undefined);`));
await edit('src/types/orders.ts',s=>s.replace("['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']", "['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'returned']"));
await edit('src/utils/orders.ts',s=>s.replace("  confirmed: 'Confirmed',","  confirmed: 'Confirmed',\n  processing: 'Processing',\n  packed: 'Packed',\n  returned: 'Returned',"));
await edit('src/app/auth/[mode].tsx',s=>s.replace("import { useState } from 'react';","import { useState } from 'react';\nimport { remote,remoteMode } from '../../services/remote';").replace('  const [notice, setNotice] = useState(false);',"  const [notice, setNotice] = useState(false);\n  const [message,setMessage]=useState('');\n  const [busy,setBusy]=useState(false);").replace('Authentication preview. Supabase is not connected; forms validate locally. No account,\n            email or OTP is created.',"{remoteMode?'Secure authentication with your boutique account. Sign in again after restarting the application.':'Authentication is not connected. No account is created.'}").replace('void form.handleSubmit(() => {\n              Keyboard.dismiss();\n              setNotice(true);\n            })();',`void form.handleSubmit(async values => {
              Keyboard.dismiss();if(!remoteMode){setNotice(true);return;}setBusy(true);setMessage('');
              try{if(mode==='login'){await remote.login(values.email,values.password);router.replace('/');}
              else if(mode==='register'){const signedIn=await remote.register(values.email,values.password,values.name,values.phone);setMessage(signedIn?'Account created. You are signed in.':'Check your email to confirm your account before signing in.');}
              else if(mode==='forgot'){await remote.forgot(values.email);setMessage('If eligible, a reset email has been sent.');}
              else {await remote.verify(email||values.email,values.otp);setMessage('Email verified.');}
              }catch(error){setMessage(error instanceof Error?error.message:'Authentication failed.');}finally{setBusy(false);}
            })();`).replace('{text.action}',"{busy?'Please wait…':text.action}").replace("        {mode === 'login' && (\n          <TextLink", "        {!!message&&<Body accessibilityRole=\"alert\" style={{color:t.colors.primary,marginVertical:12}}>{message}</Body>}\n        {mode === 'login' && (\n          <TextLink").replace('Privacy and terms must be approved before account creation becomes available.','Review the boutique privacy policy and terms before creating your account.'));
for(const [full,source] of pending)await writeFile(full,source);
await copyFile(resolve(import.meta.dirname,'remote.ts'),resolve(mobile,'src/services/remote.ts'));
console.log('Connected customer authentication, COD checkout and order updates to shared RPCs.');
