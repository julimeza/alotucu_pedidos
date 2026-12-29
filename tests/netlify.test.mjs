import {test} from 'node:test';
import assert from 'node:assert/strict';

// Emula la interfaz Request/Response de Netlify y la API REST de Supabase.
// No contacta servicios externos ni utiliza credenciales reales.
test('Netlify: API pública, login seguro, pedido, envío y actualización protegida',async()=>{
 process.env.NETLIFY='true';
 process.env.ALOTUCU_LOCAL='1'; // En el alojamiento no debe activar el almacenamiento local.
 process.env.SUPABASE_URL='https://database.example';
 process.env.SUPABASE_SERVICE_ROLE_KEY='sb_secret_example_for_test';
 process.env.SESSION_SECRET='secret-test-'.repeat(4);
 process.env.ADMIN_INITIAL_PASSWORD='test-admin123';
 process.env.ADMIN_RECOVERY_PASSWORD='test-recovery123';
 const originalFetch=globalThis.fetch;
 let state=null,serial=0;
 const orders=new Map(),attempts=new Map();
 const empty=()=>new Response(null,{status:204});
 const reply=v=>Response.json(v);
 globalThis.fetch=async(url,options={})=>{
  const u=new URL(url);
  assert.equal(u.hostname,'database.example');
  assert.equal(options.headers.apikey,'sb_secret_example_for_test');
  assert(!options.headers.Authorization);
  const method=options.method||'GET';
  const table=u.pathname.split('/').at(-1);
  const data=options.body?JSON.parse(options.body):null;
  const id=u.searchParams.get('id')?.replace(/^eq\./,'');
  if(table==='alotucu_state'){
   if(method==='POST'){state??=data;return empty();}
   if(method==='PATCH'){Object.assign(state,data);return empty();}
   return reply(state?[state]:[]);
  }
  if(table==='alotucu_login_attempts'){
   if(method==='POST'){attempts.set(data.id,data);return empty();}
   if(method==='DELETE'){attempts.delete(id);return empty();}
   return reply(attempts.has(id)?[attempts.get(id)]:[]);
  }
  if(table==='alotucu_orders'){
   if(method==='POST'){const order={...data,order_number:++serial};orders.set(order.id,order);return reply([order]);}
   if(method==='PATCH'){Object.assign(orders.get(id),data);return empty();}
   if(method==='DELETE'){orders.delete(id);return empty();}
   return reply(id?(orders.has(id)?[orders.get(id)]:[]):[...orders.values()]);
  }
  throw new Error('Tabla inesperada: '+table);
 };
 try{
  const {default:handle,config}=await import('../netlify/functions/pedidos.mjs');
  assert.equal(config.path,'/api/pedidos');
  const origin='https://alotucu.example';
  let cookie='';
  const call=async(action,data,auth=false,extra={})=>handle(new Request(origin+'/api/pedidos?action='+action,{
   method:data===undefined?'GET':'POST',
   headers:{...(data===undefined?{}:{'Content-Type':'application/json',Origin:origin}),...(auth?{Cookie:cookie}:{}),...extra},
   ...(data===undefined?{}:{body:JSON.stringify(data)})
  }),{ip:'192.0.2.10'});
  let r=await call('catalog');
  assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
  const catalog=await r.json();
  assert.equal(catalog.products.length,36);
  assert(!('password_hash'in catalog));
  assert.equal((await call('orders')).status,401);
  assert.equal((await call('login',{password:'test-admin123'},false,{Origin:'https://other.example'})).status,403);
  assert.equal((await call('login',{password:'wrong'})).status,401);
  r=await call('login',{password:'test-admin123'});
  assert.equal(r.status,200);const set=r.headers.get('set-cookie');
  assert.match(set,/HttpOnly; SameSite=Strict; Max-Age=43200; Secure/);
  cookie=set.split(';')[0];
  assert.equal((await (await call('session',undefined,true)).json()).authenticated,true);
  const pizza=catalog.products.find(p=>p.category==='Pizzas'&&p.name==='Común');
  const order={name:'Cliente de prueba José',phone:'3811234567',delivery:'delivery',address:'Calle de prueba 123',district:'Centro',payment:'cash',cash:'10000',items:[{productId:pizza.id,variantId:pizza.variants[0].id,qty:1,expectedUnit:9000,extraIds:[]}]};
  r=await call('order',order);
  assert.equal(r.status,201);
  const created=await r.json();assert.equal(created.order_number,1);assert.equal(created.data.name,order.name);
  assert.equal((await call('order-update',{id:created.id,shipping:1500})).status,401);
  r=await call('order-update',{id:created.id,shipping:1500},true);
  assert.equal(r.status,200);assert.equal((await r.json()).data.shipping,1500);
  r=await call('order-update',{id:created.id,cash:'12000'},true);
  assert.equal(r.status,200);assert.equal((await r.json()).data.cash,'12000');
  assert.equal((await (await call('orders',undefined,true)).json())[0].order_number,1);
  r=await handle(new Request(origin+'/api/pedidos?action=order',{method:'POST',body:'x'.repeat(1_000_001)}),{ip:'192.0.2.10'});
  assert.equal(r.status,413);
  assert.equal((await call('logout',{},true)).status,200);
 }finally{globalThis.fetch=originalFetch;}
});
