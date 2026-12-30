import { randomBytes, randomUUID, createHmac, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { seedCatalog } from '../server/catalog.mjs';
import { parseCash, money, indispensableIngredients, productStock, ingredientBlocked, uniqueStockNames } from '../public/order-format.js';
const LOCAL=process.env.ALOTUCU_LOCAL==='1'&&!process.env.VERCEL&&!process.env.NETLIFY;
const localPath=LOCAL&&process.env.ALOTUCU_TEST_FILE?process.env.ALOTUCU_TEST_FILE:fileURLToPath(new URL('../.local-data.json',import.meta.url));
const secret=()=>process.env.SESSION_SECRET|| (LOCAL?'local-testing-secret-not-for-production':'');
const text=(v,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const norm=v=>text(v).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const integer=(v,min=0,max=100000000)=>Number.isInteger(v)&&v>=min&&v<=max;
const cleanId=v=>text(v,80);
const has=(a,v)=>a.includes(v);
const hashPassword=p=>{const salt=randomBytes(18).toString('hex');return salt+':'+scryptSync(p,salt,64).toString('hex');};
const checkPassword=(p,h)=>{try{const [salt,hash]=h.split(':');return timingSafeEqual(scryptSync(p,salt,64),Buffer.from(hash,'hex'));}catch{return false;}};
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
function cfg(){if(!LOCAL&&(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY||secret().length<32))fail('Falta configurar la base de datos y el secreto del servidor.',503);}
async function db(table,query='',opts={}){
 const url=process.env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/'+table+query;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY; const headers={apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json',...(opts.headers||{})};
 const r=await fetch(url,{...opts,headers});
 if(!r.ok){console.error('DB:',r.status,table);fail('No se pudo acceder a la base de datos.',503);}
 const raw=await r.text();return raw?JSON.parse(raw):null;
}
let localQueue=Promise.resolve();
async function localAccess(fn,write=false){
 const task=localQueue.then(async()=>{let data;try{data=JSON.parse(await readFile(localPath,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;data={state:null,orders:[],attempts:{}};}
 // Asignar números a pedidos antiguos, conservando los números ya asignados.
 let last=Number.isSafeInteger(data.lastOrderNumber)?data.lastOrderNumber:0;
 for(const o of data.orders)if(Number.isSafeInteger(o.order_number)&&o.order_number>last)last=o.order_number;
 for(const o of [...data.orders].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id))){
  if(!Number.isSafeInteger(o.order_number)||o.order_number<1)o.order_number=++last;
 }
 data.lastOrderNumber=last;
 const result=await fn(data);if(write){const tmp=localPath+'.tmp';await writeFile(tmp,JSON.stringify(data,null,2));await rename(tmp,localPath);}
 return result;}); localQueue=task.catch(()=>{});return task;
}
function initialization(){
 const p=process.env.ADMIN_INITIAL_PASSWORD||(LOCAL?'local-admin-cambiar-2026':''); const r=process.env.ADMIN_RECOVERY_PASSWORD||(LOCAL?'local-respaldo-cambiar-2026':'');
 if(p.length<8||r.length<8||p===r)fail('Configurá dos contraseñas iniciales distintas de al menos 8 caracteres.',503);
 return {id:1,catalog:structuredClone(seedCatalog),password_hash:hashPassword(p),recovery_hash:hashPassword(r),auth_version:randomUUID()};
}
async function readState(){
 if(LOCAL)return localAccess(d=>d.state??(d.state=initialization()),true);
 let rows=await db('alotucu_state','?id=eq.1&select=*');if(rows.length)return rows[0];
 await db('alotucu_state','?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates'},body:JSON.stringify(initialization())});
 rows=await db('alotucu_state','?id=eq.1&select=*');if(!rows.length)fail('No se pudo inicializar el catálogo.',503);return rows[0];
}
// Upgrade untouched v1 menus automatically; never overwrite a custom menu without confirmation.
const LEGACY_FINGERPRINT='e381d0e4bdcae16d8e5c5c5f31125527046e8e88955578146d157c9e522626a1';
const canonical=o=>Array.isArray(o)?o.map(canonical):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,canonical(o[k])])):o;
function legacyFingerprint(c){
 try{return createHash('sha256').update(JSON.stringify(canonical({products:c.products.map(({available,...p})=>p),extras:c.extras.map(({available,...e})=>e)}))).digest('hex');}catch{return '';}
}
async function getState(){
 const state=await readState();
 if(state.catalog.revision!==2&&legacyFingerprint(state.catalog)===LEGACY_FINGERPRINT){
  const c=structuredClone(seedCatalog);
  c.settings={...c.settings,...state.catalog.settings};
  c.blockedIngredients=state.catalog.blockedIngredients||[];
  for(const p of c.products)p.available=state.catalog.products.find(x=>x.id===p.id)?.available!==false;
  for(const e of c.extras)e.available=state.catalog.extras.find(x=>x.id===e.id)?.available!==false;
  await patchState({catalog:c});state.catalog=c;
 }
 return state;
}
function sauceOptions(p){
 if(Array.isArray(p.sauceOptions))return p.sauceOptions;
 return [...new Set([...(p.aderezos&&p.ingredients.some(x=>norm(x)==='aderezo')?['Mayonesa','Savora']:[]),...p.ingredients.filter(x=>['mayonesa','barbacoa'].includes(norm(x)))])];
}
async function patchState(patch){if(LOCAL)return localAccess(d=>Object.assign(d.state,patch),true);await db('alotucu_state','?id=eq.1',{method:'PATCH',body:JSON.stringify(patch)});}
const sign=s=>createHmac('sha256',secret()).update(s).digest('base64url');
function cookie(res,value,age=43200){res.setHeader('Set-Cookie',`alotucu_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${LOCAL?'':'; Secure'}`);}
function session(res,state){const val=Buffer.from(JSON.stringify({v:state.auth_version,exp:Date.now()+43200000})).toString('base64url');cookie(res,val+'.'+sign(val));}
function auth(req,state){const raw=(req.headers.cookie||'').split('; ').find(c=>c.startsWith('alotucu_session='))?.slice(16)||'';const [val,sig]=raw.split('.');try{if(!val||!sig||!timingSafeEqual(Buffer.from(sig),Buffer.from(sign(val))))return false;const p=JSON.parse(Buffer.from(val,'base64url').toString());return p.exp>Date.now()&&p.v===state.auth_version;}catch{return false;}}
function needAuth(req,state){if(!auth(req,state))fail('Ingresá con la contraseña del local.',401);}
function checkOrigin(req){const origin=req.headers.origin;if(!origin)return;try{if(new URL(origin).host!==req.headers.host)fail('Origen no permitido.',403);}catch(e){if(e.status)throw e;fail('Origen no permitido.',403);}}
async function body(req){let raw=req.body;if(raw===undefined){let chunks='',len=0;for await(const chunk of req){len+=chunk.length;if(len>1_000_000)fail('Solicitud demasiado grande.',413);chunks+=chunk;}raw=chunks;}if(typeof raw==='string'){try{return JSON.parse(raw||'{}');}catch{fail('Datos inválidos.');}}return raw&&typeof raw==='object'?raw:{};}
function json(res,status,data){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(data));}
async function recordAttempt(req,success){
 const ip=String(req.headers['x-real-ip']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
 const id=sign('attempt:'+ip),now=Date.now(),expiry=new Date(now+15*60*1000).toISOString();
 if(LOCAL){return localAccess(d=>{let a=d.attempts[id];if(!a||Date.parse(a.expires_at)<=now)a={attempts:0,expires_at:expiry};if(success===null){if(a.attempts>=8)fail('Demasiados intentos. Esperá 15 minutos.',429);return;}if(success)delete d.attempts[id];else{a.attempts++;d.attempts[id]=a;}},true);}
 const arr=await db('alotucu_login_attempts','?id=eq.'+encodeURIComponent(id));let a=arr[0];if(!a||Date.parse(a.expires_at)<=now)a={id,attempts:0,expires_at:expiry};if(success===null){if(a.attempts>=8)fail('Demasiados intentos. Esperá 15 minutos.',429);return;}
 if(success){await db('alotucu_login_attempts','?id=eq.'+encodeURIComponent(id),{method:'DELETE'});return;}
 a.attempts++;await db('alotucu_login_attempts','?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify(a)});
}
function password(v){if(typeof v!=='string'||v!==v.trim()||v.length<8||v.length>128)fail('Usá una contraseña de 8 a 128 caracteres.');return v;}
function validateCatalog(c){
 if(!c||!Array.isArray(c.products)||!Array.isArray(c.extras)||!Array.isArray(c.blockedIngredients)||c.products.length>500||c.extras.length>100)fail('Catálogo inválido.');
 const settings=c.settings||{};const ids=new Set(),exids=new Set();
 const extras=c.extras.map(e=>{const id=cleanId(e.id),name=text(e.name,80);if(!id||!name||exids.has(id)||!integer(e.price))fail('Revisá los agregados.');exids.add(id);return{id,name,price:e.price,available:e.available!==false};});
 const products=c.products.map(p=>{let id=cleanId(p.id),name=text(p.name,100),category=text(p.category,60);if(!id||!name||!category||ids.has(id)||!Array.isArray(p.variants)||!p.variants.length||p.variants.length>20||!Array.isArray(p.ingredients)||!Array.isArray(p.extraIds))fail('Revisá los productos y sus precios.');ids.add(id);const vs=new Set();const variants=p.variants.map(v=>{const id=cleanId(v.id),name=text(v.name,60);if(!id||!name||vs.has(id)||!integer(v.price,1))fail('Cada presentación debe tener nombre y precio positivo.');vs.add(id);return{id,name,price:v.price};});return{id,name,category,desc:text(p.desc,500),ingredients:[...new Set(p.ingredients.map(v=>text(v,80)).filter(Boolean))].slice(0,50),essentialIngredients:indispensableIngredients(p).map(v=>text(v,80)).filter(Boolean).slice(0,50),variants,extraIds:[...new Set(p.extraIds.filter(v=>exids.has(v)))],available:p.available!==false,spicy:!!p.spicy,sauceOptions:[...new Set(sauceOptions(p).map(v=>text(v,80)).filter(Boolean))].slice(0,25),aderezos:sauceOptions(p).length>0};});
 return {revision:c.revision===2?2:1,products,extras,blockedIngredients:uniqueStockNames(c.blockedIngredients.map(v=>text(v,80)).filter(Boolean)).slice(0,1000),stockIngredients:uniqueStockNames((Array.isArray(c.stockIngredients)?c.stockIngredients:[]).map(v=>text(v,80)).filter(Boolean)).slice(0,1000),settings:{name:text(settings.name,80)||'A Lo Tucu',phone:'5493815308444',address:text(settings.address,180)||'Diagonal Luis Agote 495',hours:text(settings.hours,80)||'21:00 a 00:30',accepting:settings.accepting!==false}};
}
function available(p,c){return productStock(p,c).available;}
function mobile(v){let s=text(v,35).replace(/\D/g,''); if(s.length===10)s='549'+s;else if(s.length===12&&s.startsWith('54'))s='549'+s.slice(2);if(!/^549\d{10}$/.test(s))fail('Ingresá tu celular argentino con código de área (10 dígitos, sin 0 ni 15).');return s;}
function validatedCash(v,minimum){
 if(v===undefined||v===null||(typeof v==='string'&&!v.trim()))return '';
 const amount=parseCash(v);
 if(amount===null)fail('Ingresá un monto de efectivo válido en pesos, sin centavos.');
 if(amount<minimum)fail('El efectivo indicado debe alcanzar al menos '+money(minimum)+'. Si todavía no sabés con cuánto vas a pagar, dejalo en blanco.');
 return String(amount);
}
function makeOrder(b,c){
 if(!c.settings.accepting)fail('El local no está tomando pedidos en este momento.',409);
 const name=text(b.name,100),phone=mobile(b.phone),delivery=b.delivery,payment=b.payment;
 if(!name||!has(['pickup','delivery'],delivery)||!has(['cash','transfer'],payment))fail('Completá nombre, entrega y pago.');
 const address=delivery==='delivery'?text(b.address,200):'',district=delivery==='delivery'?text(b.district,100):'',reference=delivery==='delivery'?text(b.reference,200):'';
 if(delivery==='delivery'&&(!address||!district))fail('Ingresá dirección y barrio.');
 if(!Array.isArray(b.items)||!b.items.length||b.items.length>50)fail('El carrito está vacío o es demasiado grande.');
 let subtotal=0;
 const items=b.items.map(i=>{
   const p=c.products.find(p=>p.id===i.productId),v=p?.variants.find(v=>v.id===i.variantId);
   if(!p||!v||!available(p,c))fail('Un producto ya no está disponible. Actualizá el carrito.',409);
   if(!integer(i.qty,1,30))fail('Cantidad inválida.');
   if(Array.isArray(i.sauces)&&i.sauces.length)fail('La carta se actualizó. Recargá la página y personalizá el producto.',409);
   const allowedSauces=sauceOptions(p);
   const requestedRemoved=Array.isArray(i.removed)?[...new Set(i.removed)]:[];
   if(requestedRemoved.some(x=>!p.ingredients.includes(x)||allowedSauces.includes(x)))fail('Cambió la composición de un producto. Volvé a personalizarlo.',409);
   const removed=requestedRemoved;
   const requestedSauces=Array.isArray(i.removedSauces)?[...new Set(i.removedSauces)]:[];
   if(requestedSauces.some(x=>!allowedSauces.includes(x))||(i.removeAllSauces===true&&!allowedSauces.length))fail('Cambió una opción de aderezo. Volvé a personalizar el producto.',409);
   const removeAllSauces=i.removeAllSauces===true&&allowedSauces.length>0;
   const removedSauces=removeAllSauces?[]:requestedSauces;
   const stock=productStock(p,c);
   if(stock.missingIngredients.some(x=>!removed.includes(x))||(!removeAllSauces&&stock.missingSauces.some(x=>!removedSauces.includes(x))))fail('Ahora '+p.name+' se prepara sin '+stock.omissions.join(', ')+'. Editá el producto en tu carrito para confirmar.',409);
   const extraIds=Array.isArray(i.extraIds)?[...new Set(i.extraIds)]:[];
   const extras=extraIds.map(id=>{const e=c.extras.find(e=>e.id===id&&e.available&&p.extraIds.includes(id)&&!ingredientBlocked(c,e.name));if(!e)fail('Un agregado ya no está disponible.',409);return {name:e.name,price:e.price};});
   const unitPrice=v.price+extras.reduce((s,e)=>s+e.price,0);
   // Never silently accept a change in published price.
   if(i.expectedUnit!==unitPrice)fail('Cambió el precio de un producto. Volvé a agregarlo al carrito.',409);
   subtotal+=unitPrice*i.qty;
   return {name:p.name,category:p.category,variant:v.name,qty:i.qty,unitPrice,removed,stockOmissions:stock.omissions,extras,spicy:p.spicy&&has(['con','sin'],i.spicy)?i.spicy:'',removedSauces,removeAllSauces,note:text(i.note,200)};
 });
 const cash=payment==='cash'?validatedCash(b.cash,subtotal):'';
 return {name,phone,delivery,payment,address,district,reference,cash,notes:text(b.notes,200),items,subtotal,shipping:delivery==='pickup'?0:null,paid:false,completed:false};
}
async function createOrder(data){
 const o={id:randomUUID(),created_at:new Date().toISOString(),data};
 if(LOCAL)return localAccess(d=>{o.order_number=++d.lastOrderNumber;d.orders.unshift(o);return o;},true);
 // La secuencia PostgreSQL asigna un número único incluso con pedidos simultáneos.
 const rows=await db('alotucu_orders','',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(o)});
 if(!rows?.[0]?.order_number)fail('No se pudo obtener el número del pedido. Revisá la configuración de la base de datos.',503);
 return rows[0];
}
async function orders(){if(LOCAL)return localAccess(d=>d.orders.filter(o=>!o.data.completed));return db('alotucu_orders','?data->>completed=eq.false&order=order_number.desc&limit=200');}
async function oneOrder(id){if(!/^[\da-f-]{36}$/i.test(id))fail('Pedido no válido.');const o=LOCAL?await localAccess(d=>d.orders.find(o=>o.id===id)): (await db('alotucu_orders','?id=eq.'+id))[0];if(!o)fail('Pedido no encontrado.',404);return o;}
async function patchOrder(o,patch){Object.assign(o.data,patch);if(LOCAL)await localAccess(d=>{const i=d.orders.findIndex(x=>x.id===o.id);d.orders[i]=o;},true);else await db('alotucu_orders','?id=eq.'+o.id,{method:'PATCH',body:JSON.stringify({data:o.data})});return o;}
async function deleteOrder(o){if(LOCAL)await localAccess(d=>{d.orders=d.orders.filter(x=>x.id!==o.id);},true);else await db('alotucu_orders','?id=eq.'+o.id,{method:'DELETE'});}
export default async function handler(req,res){
 try {
 cfg();const url=new URL(req.url,'http://local'),action=url.searchParams.get('action')||'catalog';
 const method=req.method||'GET';if(!['GET','POST'].includes(method))fail('Método no permitido.',405);
 const state=await getState();
 if(method==='GET'){
  if(action==='catalog')return json(res,200,state.catalog);
  if(action==='session')return json(res,200,{authenticated:auth(req,state)});
  if(action==='orders'){needAuth(req,state);return json(res,200,await orders());}
  fail('Acción desconocida.',404);
 }
 checkOrigin(req);const b=await body(req);
 if(action==='login'||action==='recover'){
  await recordAttempt(req,null);const p=text(b.password,128);
  if(action==='login'){
   if(!checkPassword(p,state.password_hash)){await recordAttempt(req,false);fail('Contraseña incorrecta.',401);}
   await recordAttempt(req,true);session(res,state);return json(res,200,{ok:true});
  }
  if(!checkPassword(p,state.recovery_hash)){await recordAttempt(req,false);fail('Contraseña de respaldo incorrecta.',401);}
  const newPassword=password(b.newPassword);if(checkPassword(newPassword,state.recovery_hash))fail('La contraseña nueva debe ser distinta de la de respaldo.');
  const patch={password_hash:hashPassword(newPassword),auth_version:randomUUID()};await patchState(patch);await recordAttempt(req,true);session(res,{...state,...patch});return json(res,200,{ok:true});
 }
 if(action==='order')return json(res,201,await createOrder(makeOrder(b,state.catalog)));
 needAuth(req,state);
 if(action==='logout'){cookie(res,'',0);return json(res,200,{ok:true});}
 if(action==='catalog'){const catalog=validateCatalog(b.catalog);await patchState({catalog});return json(res,200,catalog);}
 if(action==='restore-catalog'){if(b.confirm!==true)fail('Confirmá la restauración.');const catalog={...structuredClone(seedCatalog),settings:{...seedCatalog.settings,...state.catalog.settings}};await patchState({catalog});return json(res,200,catalog);}
 if(action==='password'){
  if(!checkPassword(text(b.currentPassword,128),state.password_hash))fail('La contraseña actual no es correcta.',401);
  const p=password(b.newPassword);const r=b.newRecovery?password(b.newRecovery):null;
  if(r?p===r:checkPassword(p,state.recovery_hash))fail('Las contraseñas deben ser distintas.');
  const patch={password_hash:hashPassword(p),auth_version:randomUUID(),...(r?{recovery_hash:hashPassword(r)}:{})};
  await patchState(patch);session(res,{...state,...patch});return json(res,200,{ok:true});
 }
 if(action==='order-update'){const o=await oneOrder(text(b.id,36));const patch={};if('shipping'in b){if(o.data.delivery==='pickup'&&b.shipping!==0)fail('El retiro no tiene envío.');if(!integer(b.shipping))fail('Ingresá un costo válido.');patch.shipping=b.shipping;}if('cash'in b){if(o.data.payment!=='cash')fail('El pedido no se paga en efectivo.');const shipping=patch.shipping??o.data.shipping;patch.cash=validatedCash(b.cash,o.data.subtotal+(shipping??0));}if('paid'in b){if(o.data.payment!=='transfer')fail('El pago es en efectivo.');if((patch.shipping??o.data.shipping)===null)fail('Primero confirmá el costo de envío.');patch.paid=b.paid===true;}return json(res,200,await patchOrder(o,patch));}
 if(action==='order-delete'){await deleteOrder(await oneOrder(text(b.id,36)));return json(res,200,{ok:true});}
 fail('Acción desconocida.',404);
 }catch(e){if(!e.status)console.error(e);return json(res,e.status||500,{error:e.status?e.message:'Ocurrió un error. Intentá nuevamente.'});}
}
export {makeOrder,validateCatalog,available};
