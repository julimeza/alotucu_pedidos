import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import * as format from '../public/order-format.js';
import {seedCatalog} from '../server/catalog.mjs';

const sample={id:'B6C4E399-test',order_number:1,created_at:'2026-12-28T22:00:00Z',data:{
 name:'Cliente de prueba',phone:'5493810000000',delivery:'delivery',address:'Calle de prueba 123',district:'Barrio de prueba',payment:'cash',cash:'30000',subtotal:28000,shipping:1500,paid:false,
 items:[
  {name:'Americana doble',category:'Hamburguesas',variant:'Porción',qty:1,unitPrice:11000,removed:['Verduras','Huevo'],removedSauces:['Mayonesa'],extras:[{name:'Cheddar',price:1000}]},
  {name:'Triple jamón y queso',category:'Sanguchitos de miga',variant:'Tostados',qty:1,unitPrice:6000},
  {name:'Lomo común',category:'Sanguches',variant:'Porción',qty:1,unitPrice:11000}
 ]
}};
const scenario=patch=>({...sample,data:{...sample.data,...patch}});

test('confirmación con resumen, precios, envío, total y pago en efectivo',()=>{
 const msg=format.ownerTotalMessage(sample);
 assert.match(msg,/A LO TUCU \| Pedido 1/);assert(!msg.includes('B6C4E399'));
 const client=format.orderMessage(sample);assert.match(client,/A LO TUCU \| Pedido 1/);assert(client.indexOf('Nombre: Cliente de prueba')<client.indexOf('Detalle del pedido'));
 assert(!client.includes('B6C4E399'));
 assert.match(msg,/\*Resumen de tu pedido\*\n• 1 x Americana doble — \$11\.000\n• 1 x Triple jamón y queso \(Tostados\) — \$6\.000\n• 1 x Lomo común — \$11\.000/);
 assert.match(msg,/Subtotal: \$28\.000\n\u{1F6F5} Envío: \$1\.500\n\u{1F4B0} \*TOTAL A PAGAR: \$29\.500\*/u);
 assert.match(msg,/Pago: Efectivo · paga con \$30\.000/);
 assert(!msg.includes('comprobante'));
 assert.match(format.orderMessage(sample),/Sin verduras, sin huevo, sin mayonesa/);
});

test('transferencia pendiente, confirmada, retiro y envío sin cotizar',()=>{
 const pending=format.ownerTotalMessage(scenario({payment:'transfer',cash:'',shipping:null}));
 assert.match(pending,/TOTAL A PAGAR: a confirmar/);assert(!pending.includes('TOTAL A PAGAR: $28.000'));
 const transfer=format.ownerTotalMessage(scenario({payment:'transfer',cash:''}));
 assert.match(transfer,/Pago: Transferencia/);assert.match(transfer,/envianos el comprobante/);
 const paid=scenario({payment:'transfer',paid:true});
 assert.match(format.ownerTotalMessage(paid),/Pago recibido/);assert(!format.ownerTotalMessage(paid).includes('envianos el comprobante'));
 assert.match(format.ownerPaidMessage(paid),/Total abonado: \$29\.500/);
 const pickup=scenario({delivery:'pickup',shipping:0});
 assert.match(format.ownerTotalMessage(pickup),/Retiro en el local: \$0/);
 assert.match(format.ownerTotalMessage(pickup),/TOTAL A PAGAR: \$28\.000/);
 assert.match(format.ownerReadyMessage(pickup,'Diagonal Luis Agote 495'),/listo para retirar/);
 assert.match(format.ownerReadyMessage(pickup,'Diagonal Luis Agote 495'),/Retiro en: Diagonal Luis Agote 495/);
});

async function ownerLinks(order,includeHtml=false,desktop=false){
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const root={innerHTML:''};
 const doc={querySelector:s=>s==='#order-list'?root:{addEventListener(){},classList:{add(){},remove(){}}},addEventListener(){}};
 const ctx={...format,document:doc,window:{addEventListener(){}},navigator:{userAgent:desktop?'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0':'Mozilla/5.0 (Linux; Android 14) Mobile'},location:{search:'?admin=1'},URL,URLSearchParams,setInterval(){},setTimeout(){},clearTimeout(){},console,__seed:structuredClone(seedCatalog),__orders:[order]};
 runInNewContext(source.replace(/^import[^\n]*\n/,'').replace(/\binit\(\);\s*$/,'')+'\n catalog=__seed;orders=__orders;renderOrders();',ctx);
 if(includeHtml)return root.innerHTML;
 return [...root.innerHTML.matchAll(/href="(https:\/\/(?:wa\.me|web\.whatsapp\.com)\/[^"]+)"[^>]*>(.*?)<\/a>/g)].map(m=>({label:m[2],href:m[1].replace(/&amp;/g,'&'),text:new URL(m[1].replace(/&amp;/g,'&')).searchParams.get('text')}));
}

test('los botones reales del panel codifican correctamente emojis y saltos de línea',async()=>{
 const links=await ownerLinks(sample);
 assert.equal(links.find(x=>x.label.includes('Enviar total')).text,format.ownerTotalMessage(sample));
 const cadete=links.find(x=>x.label.includes('va el cadete')).text;
 assert.match(cadete,/\u{1F6F5} \*¡Ahí va el cadete!\*/u);
 assert.match(cadete,/Esperalo afuera|esperalo afuera/);
 assert(links.every(x=>!x.text.includes('\uFFFD')&&!x.text.includes('B6C4E399')&&x.text.includes('Pedido 1')));
 const pending=await ownerLinks(scenario({shipping:null}));
 assert(!pending.some(x=>x.label.includes('Enviar total')));
 const paid=await ownerLinks(scenario({payment:'transfer',paid:true}));
 assert.equal(paid.find(x=>x.label.includes('pago recibido')).text,format.ownerPaidMessage(scenario({payment:'transfer',paid:true})));
 const pickup=await ownerLinks(scenario({delivery:'pickup',shipping:0}));
 assert.match(pickup.find(x=>x.label.includes('listo para retirar')).text,/listo para retirar/);
});

test('efectivo: comida $9.000, envío $1.500, billete de $10.000',async()=>{
 const base={subtotal:9000,items:[{name:'Común',category:'Pizzas',variant:'Entera',qty:1,unitPrice:9000}],shipping:1500,cash:'10.000'};
 const short=scenario(base);
 assert.deepEqual(format.cashStatus(short.data),{kind:'insufficient',amount:10000,total:10500,missing:500});
 const text=format.ownerTotalMessage(short);
 assert.match(text,/TOTAL A PAGAR: \$10\.500/);
 assert.match(text,/Faltan \$500/);
 assert.match(text,/\*¿CON CUÁNTO VAS A PAGAR EN EFECTIVO\?\*$/);
 assert(!text.includes('Vuelto:'));
 const html=await ownerLinks(short,true);
 assert.match(html,/notice error cash-correction"><b>Faltan \$500 · Efectivo indicado: \$10\.000/);
 assert.match(html,/class="cash-form col"/);
 assert.match(html,/name="cash"[^>]*value=""/);
 const links=await ownerLinks(short);
 assert.equal(links.find(x=>x.label.includes('Enviar total y consultar efectivo')).text,text);
 const revised=scenario({...base,cash:'12000'});
 assert.match(format.ownerTotalMessage(revised),/Vuelto: \$1\.500/);
 assert.match(await ownerLinks(revised,true),/<details class="cash-compact"><summary>Efectivo: \$12\.000 · Vuelto: \$1\.500/);
 assert(!(await ownerLinks(revised,true)).includes("cash-correction"));
 assert(!format.ownerTotalMessage(revised).includes("¿CON CUÁNTO"));
 assert.match(format.ownerTotalMessage(scenario({...base,cash:'10500'})),/Pagás justo, sin vuelto/);
 const unknown=scenario({...base,cash:''});
 assert.match(format.ownerTotalMessage(unknown),/\*¿CON CUÁNTO VAS A PAGAR EN EFECTIVO\?\*$/);
 const pending=scenario({...base,shipping:null});
 assert.equal(format.cashStatus(pending.data).kind,'pending');
 assert(!(await ownerLinks(pending,true)).includes('cash-form'));
 assert(!format.ownerTotalMessage(pending).includes('Vuelto:'));
 assert(!format.orderMessage(scenario({...base,cash:'',delivery:'pickup',shipping:0})).includes('¿Con cuánto vas a pagar'));
 assert.equal(format.cashStatus(scenario({...base,payment:'transfer'}).data).kind,'transfer');
 assert(!((await ownerLinks(scenario({...base,payment:'transfer'}),true)).includes('cash-form')));
 for(const raw of ['10.000','$10.000','10000','10 000'])assert.equal(format.parseCash(raw),10000);
 for(const raw of ['','abc','-10','10,50','10.00',null])assert.equal(format.parseCash(raw),null);
});

test('WhatsApp de escritorio y móvil con Unicode original y sin controles de copia',async()=>{
 for(const device of [true,false]){
  const links=await ownerLinks(sample,false,device);
  assert(links.length>=3);
  for(const link of links){
   assert.equal(new URL(link.href).hostname,device?'web.whatsapp.com':'wa.me');
   assert.equal(new URL(link.href).searchParams.get('text'),link.text);
   assert(!link.text.includes('\uFFFD'));
   assert.match(link.href,/%F0%9F/);
  }
  assert(!(await ownerLinks(sample,true,device)).includes('data-wa-message'));
  const cadete=links.find(x=>x.label.includes('va el cadete'));
  assert.match(cadete.text,/\u{1F6F5}/u);
 }
});
