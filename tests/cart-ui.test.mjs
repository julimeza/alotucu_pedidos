import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import * as format from '../public/order-format.js';
import {seedCatalog} from '../server/catalog.mjs';
import {makeOrder} from '../api/pedidos.js';

// Lightweight DOM fixture: exercises the actual customer handlers without
// requiring a Chromium installation or sending any message to WhatsApp.
function harness(source,initialCatalog=seedCatalog){
 const handlers={},storage=new Map();let form=null,editorCount=0,totalButton={textContent:''};
 const nodes={app:{},cart:{},'mobile-cart':{},toast:{textContent:'',classList:{add(){},remove(){}}}};
 const modal={open:false,dataset:{},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}};
 function attr(html,k){return html.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'))?.[1]||'';}
 function parse(html){
   const inputs=[...html.matchAll(/<input\b[^>]*>/g)].map(([tag])=>({name:attr(tag,'name'),value:attr(tag,'value'),type:attr(tag,'type')||'text',checked:/\bchecked\b/.test(tag),disabled:/\bdisabled\b/.test(tag)}));
   for(const m of html.matchAll(/<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/g))inputs.push({name:attr(m[1],'name'),value:m[2],type:'textarea'});
   return inputs;
 }
 function selectControl(f,name,value){
   const control=f.controls.find(i=>i.name===name&&(value===undefined||i.value===value));
   if(!control)return null;
   return {get checked(){return control.checked;},set checked(x){if(x&&control.type==='radio')f.controls.filter(c=>c.name===name).forEach(c=>c.checked=false);control.checked=x;}};
 }
 function makeForm(html){
   const tag=html.match(/<form\b[^>]*>/)?.[0];if(!tag)return null;
   const f={id:attr(tag,'id'),dataset:{id:attr(tag,'data-id'),editId:attr(tag,'data-edit-id')},controls:parse(html),submit:{disabled:false},matches:s=>s==='form'};
   f.elements=new Proxy({}, {get:(_,name)=>f.controls.find(i=>i.name===name)});
   f.querySelector=s=>{
     if(s==='button[type=submit]')return f.submit;
     if(s==='#unit-mode')return {hidden:false};
     if(s==='#unit-editors')return {set innerHTML(v){f.controls=f.controls.filter(x=>!/-\d+$/.test(x.name)).concat(parse(v));editorCount=(v.match(/class="unit-editor"/g)||[]).length;}};
     const m=s.match(/^\[name="([^"]+)"\](?:\[value="([^"]+)"\])?$/);return m?selectControl(f,m[1],m[2]):null;
   };
   f.querySelectorAll=s=>s==='.unit-editor'?Array.from({length:editorCount},()=>({})):[];
   editorCount=(html.match(/class="unit-editor"/g)||[]).length;return f;
 }
 Object.defineProperty(modal,'innerHTML',{get(){return this.html||'';},set(v){this.html=v;form=makeForm(v);totalButton={textContent:''};}});
 nodes.modal=modal;
 const document={querySelector(s){if(s==='#product-form'||s==='#checkout-form')return form?.id===s.slice(1)?form:null;if(s==='#add-product')return totalButton;return nodes[s.slice(1)]||null;},addEventListener(type,fn){handlers[type]=fn;}};
 class MockFormData{
   constructor(f){this.data=f.controls.filter(x=>!x.disabled&&x.name&&(!['radio','checkbox'].includes(x.type)||x.checked)).map(x=>[x.name,x.value]);}
   get(k){return this.data.find(x=>x[0]===k)?.[1]??null;}
   getAll(k){return this.data.filter(x=>x[0]===k).map(x=>x[1]);}
   has(k){return this.data.some(x=>x[0]===k);}
   [Symbol.iterator](){return this.data[Symbol.iterator]();}
 }
 const sandbox={...format,document,window:{addEventListener(){}},navigator:{},location:{search:'',origin:'http://localhost:5173',protocol:'http:',hostname:'localhost'},
  FormData:MockFormData,URLSearchParams,crypto:globalThis.crypto,console,setInterval(){},setTimeout(){},clearTimeout(){},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  fetch:async(url,opts)=>{assert.match(url,/action=order/);const data=makeOrder(JSON.parse(opts.body),initialCatalog);return {ok:true,json:async()=>({id:'test-order-1234',data})};}
 };
 const js=source.replace(/^import[^\n]*\n/,'').replace(/\binit\(\);\s*$/,'');
 runInNewContext(js+'\n catalog=__seed;',Object.assign(sandbox,{__seed:structuredClone(initialCatalog)}));
 return {nodes,modal,storage,get form(){return form;},get totalButton(){return totalButton;},click:async(action,id='',delta='')=>handlers.click({target:{closest:()=>({dataset:{action,id,delta}})}}),submit:async()=>handlers.submit({target:form,preventDefault(){}})};
}

test('Agregar abre el formulario y agrega los 36 productos sin errores',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const h=harness(source);
 for(let i=0;i<seedCatalog.products.length;i++){
   const p=seedCatalog.products[i];
   await h.click('product',p.id);
   assert.equal(h.modal.open,true,'No se abrió el formulario: '+p.name+' — '+h.nodes.toast.textContent);
   assert.equal(h.form.id,'product-form');
   assert.match(h.totalButton.textContent,/Agregar al pedido/);
   await h.submit();
   assert.equal(h.modal.open,false,'No se agregó al carrito: '+p.name+' — '+h.nodes.toast.textContent);
   const cart=JSON.parse(h.storage.get('alotucu-cart-v2'));
   assert.equal(cart.length,i+1);
   assert.equal(cart.at(-1).expectedUnit,p.variants[0].price);
 }
 assert.match(h.nodes.cart.innerHTML,/36 unidades/);
});

test('dos hamburguesas distintas llegan al carrito y generan WhatsApp',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const h=harness(source);const p=seedCatalog.products.find(p=>p.name==='Americana doble');
 await h.click('product',p.id);
 await h.click('product-qty','','1');
 assert.equal(h.form.querySelector('[name="unit-mode"][value="individual"]').checked,true);
 h.form.querySelector('[name="removed-sauce-0"][value="Mayonesa"]').checked=true;
 h.form.querySelector('[name="removed-sauce-1"][value="Barbacoa"]').checked=true;
 h.form.querySelector('[name="extra-1"][value="cheddar"]').checked=true;
 h.form.querySelector('[name="spicy-1"][value="con"]').checked=true;
 await h.submit();
 const cart=JSON.parse(h.storage.get('alotucu-cart-v2'));
 assert.equal(cart.length,2);assert.equal(cart[0].expectedUnit,10000);assert.equal(cart[1].expectedUnit,11000);
 assert.deepEqual(cart[0].removedSauces,['Mayonesa']);assert.deepEqual(cart[1].removedSauces,['Barbacoa']);
 assert.match(h.nodes.cart.innerHTML,/\$21.000/);
 await h.click('checkout');
 assert.equal(h.form.id,'checkout-form');
 h.form.elements.name.value='Cliente de prueba';
 h.form.elements.phone.value='3811234567';
 h.form.querySelector('[name="delivery"][value="pickup"]').checked=true;
 await h.submit();
 assert.equal(h.modal.dataset.kind,'success','No se armó el pedido: '+h.nodes.toast.textContent);
 assert(!/Copiar mensaje|Si los emojis|data-wa-message/i.test(h.modal.innerHTML));
 const href=h.modal.innerHTML.match(/href="(https:\/\/wa\.me\/[^"]+)"/)?.[1];
 assert(href,'No se creó el enlace a WhatsApp');
 const message=new URL(href).searchParams.get('text');
 assert.match(message,/2 x Americana doble/);assert.match(message,/Unidad 1/);assert.match(message,/Unidad 2/);
 assert.match(message,/Unidad 1: Sin mayonesa/);assert.match(message,/Unidad 2: Sin barbacoa/);
 assert.match(message,/TOTAL: \$21.000/);
});

test('faltan cheddar y mayonesa: se puede elegir Americana, se quitan por unidad y el mensaje los identifica',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const c=structuredClone(seedCatalog);c.blockedIngredients=['Cheddar','Mayonesa','Molida'];
 const h=harness(source,c);
 const p=c.products.find(p=>p.name==='Americana doble');
 await h.click('product',p.id);
 assert.match(h.modal.innerHTML,/Se prepara sin cheddar, sin mayonesa/);
 assert.match(h.modal.innerHTML,/name="removed-0" value="Cheddar" checked disabled/);
 assert.match(h.modal.innerHTML,/name="removed-sauce-0" value="Mayonesa" checked disabled/);
 assert.match(h.modal.innerHTML,/name="extra-0" value="cheddar" disabled/);
 await h.click('product-qty','','1');
 h.form.querySelector('[name="removed-1"][value="Huevo"]').checked=true;
 await h.submit();
 const cart=JSON.parse(h.storage.get('alotucu-cart-v2'));
 assert.equal(cart.length,2);
 assert.deepEqual(cart[0].removed,['Cheddar']);
 assert.deepEqual(cart[1].removed,['Huevo','Cheddar']);
 assert.deepEqual(cart[0].removedSauces,['Mayonesa']);
 assert.deepEqual(cart[1].removedSauces,['Mayonesa']);
 assert.deepEqual(cart[0].stockOmissions,['Cheddar','Mayonesa']);
 assert.deepEqual(cart[0].extraIds,[]);
 assert.equal(cart[0].expectedUnit,10000);
 assert.match(h.nodes.cart.innerHTML,/Sin cheddar \(agotado\)/i);
 await h.click('checkout');
 h.form.elements.name.value='Cliente de prueba';
 h.form.elements.phone.value='3811234567';
 h.form.querySelector('[name="delivery"][value="pickup"]').checked=true;
 await h.submit();
 assert.equal(h.modal.dataset.kind,'success');
 const href=h.modal.innerHTML.match(/href="(https:\/\/wa\.me\/[^"]+)"/)?.[1];
 assert.match(new URL(href).searchParams.get('text'),/sin cheddar \(agotado\), sin mayonesa \(agotado\)/i);
 await h.click('close');
 await h.click('product',c.products.find(p=>p.name==='Molida común').id);
 assert.equal(h.modal.open,false);
 assert.match(h.nodes.toast.textContent,/Producto no disponible/);
});
