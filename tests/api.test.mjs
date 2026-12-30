import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {orderMessage,ownerTotalMessage,cashStatus,addStockIngredient} from '../public/order-format.js';
test('flujo completo, seguridad y persistencia',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'alotucu-test-'));
 process.env.ALOTUCU_LOCAL='1';process.env.ALOTUCU_TEST_FILE=join(dir,'data.json');
 process.env.ADMIN_INITIAL_PASSWORD='test-admin-initial-2026';process.env.ADMIN_RECOVERY_PASSWORD='test-admin-recovery-2026';
 let {default:handler}=await import('../api/pedidos.js');
 const server=http.createServer((req,res)=>handler(req,res));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let cookie='';
 async function call(action,data,authenticated=false){const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/pedidos?action='+action,{method:data===undefined?'GET':'POST',headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),...(authenticated?{Cookie:cookie}:{})},body:data===undefined?undefined:JSON.stringify(data)});const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return {status:r.status,data:await r.json()};}
 try{
  let {data:c}=await call('catalog');assert.equal(c.products.length,36);assert(!('password_hash'in c));assert.equal((await call('orders')).status,401);assert.equal((await call('catalog',{catalog:c})).status,401);assert.equal((await call('restore-catalog',{confirm:true})).status,401);
  const lomo=c.products.find(p=>p.name==='Lomo común');
  const order={name:'Test',phone:'3811234567',delivery:'delivery',payment:'transfer',address:'Calle 123',district:'Centro',items:[{productId:lomo.id,variantId:lomo.variants[0].id,qty:1,expectedUnit:11000,removed:['Verduras'],spicy:'con',removedSauces:['Mayonesa'],removeAllSauces:false,extraIds:[]}]};
  assert.equal((await call('order',{...order,items:[{...order.items[0],expectedUnit:1}]})).status,409);
  assert.equal((await call('order',{...order,items:[{...order.items[0],removed:['Lechuga']}]})).status,409);
  assert.equal((await call('order',{...order,items:[{...order.items[0],removedSauces:['Ketchup']}]})).status,409);
  let r=await call('order',order);assert.equal(r.status,201);assert.equal(r.data.order_number,1);assert.match(orderMessage(r.data),/A LO TUCU \| Pedido 1/);assert.equal(r.data.data.subtotal,11000);assert.equal(r.data.data.shipping,null);assert.deepEqual(r.data.data.items[0].removed,['Verduras']);assert.deepEqual(r.data.data.items[0].removedSauces,['Mayonesa']);const id=r.data.id;
  assert.equal((await call('login',{password:'wrong'})).status,401);assert.equal((await call('login',{password:'test-admin-initial-2026'})).status,200);assert.equal((await call('session',undefined,true)).data.authenticated,true);
  assert.equal((await call('orders',undefined,true)).data.length,1);assert.equal((await call('order-update',{id,paid:true},true)).status,400);
  r=await call('order-update',{id,shipping:1000},true);assert.equal(r.data.data.subtotal+r.data.data.shipping,12000);
  r=await call('order-update',{id,paid:true},true);assert.equal(r.data.data.paid,true);
  // El alta de ingredientes usa la misma API administrativa: sin sesión no se guarda,
  // y las variantes previas se unifican sin tocar los pedidos existentes.
  const withNew=addStockIngredient(c,{name:'Ajo',unavailable:true});
  withNew.blockedIngredients.push('Huevo frito','Huevos','Tomates');
  assert.equal((await call('catalog',{catalog:withNew})).status,401);
  const savedStock=await call('catalog',{catalog:withNew},true);
  assert.equal(savedStock.status,200);
  assert.deepEqual(savedStock.data.blockedIngredients,['Ajo','Huevo','Tomate']);
  assert.deepEqual((await call('catalog')).data.stockIngredients,['Ajo']);
  assert.equal((await call('orders',undefined,true)).data.length,1);
  c.blockedIngredients=['Molida'];assert.equal((await call('catalog',{catalog:c},true)).status,200);
  const molida=c.products.find(p=>p.name==='Molida común');
  assert.equal((await call('order',{...order,items:[{productId:molida.id,variantId:molida.variants[0].id,qty:1,expectedUnit:6000,extraIds:[]}]})).status,409);
  c.blockedIngredients=[];molida.variants[0].price=6500;assert.equal((await call('catalog',{catalog:c},true)).status,200);assert.equal((await call('catalog')).data.products.find(p=>p.name==='Molida común').variants[0].price,6500);
  const pickup=await call('order',{...order,delivery:'pickup',payment:'cash',address:'',district:''});assert.equal(pickup.status,201);assert.equal(pickup.data.order_number,2);assert.equal(pickup.data.data.shipping,0);
  assert.equal((await call('order-update',{id:pickup.data.id,shipping:5},true)).status,400);
  // Dos unidades del mismo sanguche, preparaciones distintas y mensaje agrupado.
  const carne=c.products.find(p=>p.name==='Carne común');
  const base={productId:carne.id,variantId:carne.variants[0].id,qty:1,expectedUnit:10000,extraIds:[]};
  const mixed=await call('order',{...order,delivery:'pickup',payment:'cash',items:[
   {...base,removed:['Verduras'],removedSauces:['Mayonesa'],spicy:'con',note:'Bien caliente'},
   {...base,removed:[],removedSauces:['Savora'],spicy:'sin',note:'Cortar al medio'}
  ]});
  assert.equal(mixed.status,201);assert.equal(mixed.data.order_number,3);assert.equal(mixed.data.data.subtotal,20000);
  assert.equal(mixed.data.data.items[0].removedSauces[0],'Mayonesa');assert.equal(mixed.data.data.items[1].removedSauces[0],'Savora');
  const msg=orderMessage(mixed.data);
  assert.match(msg,/2 x Carne común/);assert.match(msg,/Unidad 1/);assert.match(msg,/Unidad 2/);assert.match(msg,/Sin verduras, sin mayonesa/);
  assert.match(msg,/Unidad 1: Sin verduras, sin mayonesa/);assert.match(msg,/Unidad 2: Sin savora/);assert.ok(msg.includes('*TOTAL: $20.000*'));
  assert.equal((await call('order-delete',{id:mixed.data.id},true)).status,200);
  // Restaurar requiere autenticación y confirmación; no borra pedidos ni contraseña.
  assert.equal((await call('restore-catalog',{confirm:false},true)).status,400);
  const restored=await call('restore-catalog',{confirm:true},true);
  assert.equal(restored.data.products.find(p=>p.name==='Molida común').variants[0].price,6000);
  assert.equal((await call('orders',undefined,true)).data.length,2);
  assert.equal((await call('password',{currentPassword:'test-admin-initial-2026',newPassword:'testing1234'},true)).status,200);
  assert.equal((await call('login',{password:'test-admin-initial-2026'})).status,401);
  assert.equal((await call('recover',{password:'test-admin-recovery-2026',newPassword:'newtest1234'})).status,200);
  assert.equal((await call('login',{password:'newtest1234'})).status,200);
  assert.equal((await call('order-delete',{id},true)).status,200);
  assert.equal((await call('orders',undefined,true)).data.length,1);
  // El número no se reutiliza si se elimina un pedido, ni al reiniciar el módulo.
  ({default:handler}=await import('../api/pedidos.js?restart'));
  const simultaneous=await Promise.all([call('order',order),call('order',order)]);
  assert.deepEqual(simultaneous.map(r=>r.status),[201,201]);
  assert.deepEqual(simultaneous.map(r=>r.data.order_number).sort((a,b)=>a-b),[4,5]);
  const disk=JSON.parse(await readFile(process.env.ALOTUCU_TEST_FILE,'utf8'));
  assert.equal(disk.lastOrderNumber,5);
  for(const o of (await call('orders',undefined,true)).data)assert.equal((await call('order-delete',{id:o.id},true)).status,200);
  assert.equal((await call('order',order)).data.order_number,6);
  // Simular los datos de una versión anterior y verificar numeración cronológica.
  const legacy=JSON.parse(await readFile(process.env.ALOTUCU_TEST_FILE,'utf8'));
  delete legacy.lastOrderNumber;
  const oldA={...legacy.orders[0],id:'00000000-0000-4000-8000-000000000001',created_at:'2026-12-27T22:00:00Z'};
  const oldB={...legacy.orders[0],id:'00000000-0000-4000-8000-000000000002',created_at:'2026-12-28T22:00:00Z'};
  delete oldA.order_number;delete oldB.order_number;
  legacy.orders=[oldB,oldA];
  await writeFile(process.env.ALOTUCU_TEST_FILE,JSON.stringify(legacy));
  ({default:handler}=await import('../api/pedidos.js?legacy'));
  const migrated=(await call('orders',undefined,true)).data;
  assert.deepEqual(migrated.map(o=>o.order_number),[2,1]);
  assert.equal((await call('order',order)).data.order_number,3);
  // El envío se cotiza después: el efectivo puede alcanzar inicialmente y quedar corto.
  const pizza=restored.data.products.find(p=>p.category==='Pizzas'&&p.name==='Común');
  const v=pizza.variants.find(v=>v.price===9000);
  const cashOrder={...order,payment:'cash',cash:'10.000',items:[{productId:pizza.id,variantId:v.id,qty:1,expectedUnit:9000,extraIds:[]}]};
  assert.equal((await call('order',{...cashOrder,cash:'8000'})).status,400);
  assert.equal((await call('order',{...cashOrder,cash:'incorrecto'})).status,400);
  const created=await call('order',cashOrder);
  assert.equal(created.status,201);assert.equal(created.data.data.cash,'10000');
  const cid=created.data.id;
  assert.equal((await call('order-update',{id:cid,cash:'12000'})).status,401);
  const shipping=await call('order-update',{id:cid,shipping:1500},true);
  assert.equal(shipping.status,200);assert.equal(cashStatus(shipping.data.data).missing,500);
  assert.match(ownerTotalMessage(shipping.data),/Faltan \$500/);
  assert.equal((await call('order-update',{id:cid,cash:'10000'},true)).status,400);
  const revised=await call('order-update',{id:cid,cash:'$12.000'},true);
  assert.equal(revised.status,200);assert.equal(cashStatus(revised.data.data).change,1500);
  const exact=await call('order-update',{id:cid,cash:'10500'},true);
  assert.equal(cashStatus(exact.data.data).kind,'exact');
  const unknown=await call('order-update',{id:cid,cash:''},true);
  assert.equal(cashStatus(unknown.data.data).kind,'unknown');
  assert.equal((await call('order-update',{id:migrated[0].id,cash:'12000'},true)).status,400);
  const persisted=(await call('orders',undefined,true)).data.find(o=>o.id===cid);
  assert.equal(persisted.data.cash,'');assert.equal(persisted.data.subtotal,9000);

 }finally{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});}
});
