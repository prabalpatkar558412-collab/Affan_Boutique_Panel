import { z } from 'zod';
export const remoteMode=process.env.EXPO_PUBLIC_DATA_MODE==='supabase';
type Session={access_token:string;refresh_token:string;expires_at:number};
let session:Session|null=null;
function config(){const url=process.env.EXPO_PUBLIC_SUPABASE_URL;const key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;if(!url||!key)throw new Error('The shared Supabase backend is not configured.');return {url,key};}
async function call(path:string,body?:unknown,authenticated=false):Promise<unknown>{
 const {url,key}=config();
 if(authenticated&&!session)throw new Error('Please sign in before continuing.');
 if(session&&session.expires_at<=Date.now()/1000+30){const refreshed=await fetch(`${url}/auth/v1/token?grant_type=refresh_token`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:session.refresh_token})});if(!refreshed.ok){session=null;throw new Error('Your session expired. Please sign in again.');}setSession(await refreshed.json());}
 const response=await fetch(`${url}${path}`,{method:body===undefined?'GET':'POST',headers:{apikey:key,Authorization:`Bearer ${session?.access_token||key}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const result=await response.json();if(!response.ok)throw new Error(result.msg||result.message||result.error_description||'The boutique could not be reached. Try again.');return result;
}
function setSession(value:unknown){const parsed=z.object({access_token:z.string(),refresh_token:z.string(),expires_in:z.number()}).safeParse(value);if(parsed.success)session={...parsed.data,expires_at:Date.now()/1000+parsed.data.expires_in};}
export const remote={
 rpc:(name:string,body:unknown={})=>call(`/rest/v1/rpc/${name}`,body),
 authenticatedRpc:(name:string,body:unknown)=>call(`/rest/v1/rpc/${name}`,body,true),
 sessionActive:()=>session!==null,
 async login(email:string,password:string){const result=await call('/auth/v1/token?grant_type=password',{email,password});setSession(result);},
 async register(email:string,password:string,name:string,phone:string){const result=await call('/auth/v1/signup',{email,password,data:{name,phone}});setSession(result);return session!==null;},
 async forgot(email:string){await call('/auth/v1/recover',{email});},
 async verify(email:string,token:string){const result=await call('/auth/v1/verify',{email,token,type:'signup'});setSession(result);},
 async logout(){try{if(session)await call('/auth/v1/logout',{},true);}finally{session=null;}},
};
// Credentials and refresh tokens stay in memory; they are never written to AsyncStorage.
