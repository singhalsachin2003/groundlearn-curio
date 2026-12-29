// Every case of the parent approval rules (src/age/changePolicy.ts). Run: node app/tests/change-policy.mjs (Node 22.18 or newer).
import { checkChange, CHANGE, ASK_AGAIN_MS } from '../src/age/changePolicy.ts';
const P=['significantAppChangeRequiresParentalConsent'], A=['significantAppChangeRequiresAdultNotification'], T0=Date.parse('2027-01-10');
let bad=0;
/** o: what Apple answers ('ERR' = it fails). want: the state left behind. asks, tells: how many sheets were shown. */
async function t(name, was, o, want, asks = 0, tells = 0) {
  let s={...was}, a=0, b=0; const f=(v,d)=>async()=>{const x=v===undefined?d:v; if(x==='ERR')throw 1; return x;};
  await checkChange(was,{required:f(o.req,P),firstInstalledAt:f(o.inst,CHANGE.liveAt-1),answer:f(o.ans,null),askParent:async()=>{a++;return f(o.ask,true)()},tellAdult:async()=>{b++;await f(o.tell,undefined)()},save:async n=>{s=n},now:()=>T0});
  const ok=JSON.stringify(s)===JSON.stringify(want)&&a===asks&&b===tells; if(!ok)bad++; console.log(ok?'ok ':'BAD',name,ok?'':JSON.stringify({s,a,b}));
}
const N={held:false},H={held:true};
await t('covered child: held and asked',N,{},{held:true,askedAt:T0},1);
await t('asked yesterday: not asked again',{held:true,askedAt:T0-864e5},{},{held:true,askedAt:T0-864e5});
await t('no answer for 7 days: asked again',{held:true,askedAt:T0-ASK_AGAIN_MS},{},{held:true,askedAt:T0},1);
await t('request failed: held, retried next launch',N,{ask:'ERR'},H,1);
await t('iOS without the request',N,{ask:false},H,1);
await t('declined: stays held, not asked',{held:true,askedAt:1},{ans:'declined'},{held:true,askedAt:1});
await t('approved: locks on, done',{held:true,askedAt:1},{ans:'approved'},{held:false,done:true});
await t('approved while offline',{held:true,askedAt:1},{ans:'approved',req:'ERR',inst:'ERR'},{held:false,done:true});
await t('installed after 0.2.4: never asked',N,{inst:CHANGE.liveAt},{held:false,done:true});
await t('install date unknown: asked',N,{inst:null},{held:true,askedAt:T0},1);
await t('law does not apply',N,{req:[]},N);
await t('unknown keeps new user locked',N,{req:null},N);
await t('offline keeps a waiting child held',{held:true,askedAt:1},{req:'ERR'},{held:true,askedAt:1});
await t('law stops applying',{held:true,askedAt:1},{req:[]},N);
await t('adult told once',N,{req:A},{held:false,done:true},0,1);
await t('adult notice failed: retry',N,{req:A,tell:'ERR'},N,0,1);
await t('done: nothing',{held:false,done:true},{},{held:false,done:true});
console.log(bad ? `${bad} BAD` : 'all rules ok');
process.exit(bad ? 1 : 0);
