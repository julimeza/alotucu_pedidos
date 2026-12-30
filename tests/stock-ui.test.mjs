import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import * as format from '../public/order-format.js';
import {seedCatalog} from '../server/catalog.mjs';
import {validateCatalog} from '../api/pedidos.js';

test('panel del dueño: una sola tarjeta por insumo, alta y guardado del ingrediente',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const nodes={app:{},'admin-view':{},'stock-grid':{},toast:{textContent:'',classList:{add(){},remove(){}}}};
 const modal={open:false,dataset:{},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}};
 nodes.modal=modal;
 const handlers={};
 const document={querySelector(s){return nodes[s.slice(1)]||null;},addEventListener(event,fn){handlers[event]=fn;}};
 class TestFormData{
  constructor(f){this.data=f.values;}
  getAll(k){return this.data.filter(x=>x[0]===k).map(x=>x[1]);}
  has(k){return this.data.some(x=>x[0]===k);}
  [Symbol.iterator](){return this.data[Symbol.iterator]();}
 }
 let saved=structuredClone(seedCatalog);saved.blockedIngredients=['Huevos fritos','Huevo','Tomates'];
 const ctx={...format,document,window:{addEventListener(){}},navigator:{},location:{search:'?admin=1',origin:'https://example.test',hostname:'example.test',protocol:'https:'},URL,URLSearchParams,FormData:TestFormData,setInterval(){},setTimeout(){},clearTimeout(){},console,__seed:structuredClone(saved),
 fetch:async(url,opts)=>{assert.match(url,/action=catalog/);saved=validateCatalog(JSON.parse(opts.body).catalog);return {ok:true,json:async()=>structuredClone(saved)};}
 };
 runInNewContext(source.replace(/^import[^\n]*\n/,'').replace(/\binit\(\);\s*$/,'')+'\n catalog=__seed;logged=true;tab="stock";renderAdminView();',ctx);
 const grid=()=>nodes['stock-grid'].innerHTML;
 const click=async(action,value='')=>handlers.click({target:{closest:()=>({dataset:{action,value}})}});
 assert.match(nodes['admin-view'].innerHTML,/\+ Ingrediente/);
 assert.equal((grid().match(/data-value="Huevo"/g)||[]).length,1);
 assert.equal((grid().match(/data-value="Tomate"/g)||[]).length,1);
 assert.doesNotMatch(grid(),/data-value="Huevos fritos"|data-value="Tomates"|data-value="Papas fritas"/);
 await click('toggle-ingredient','Huevo');
 assert.deepEqual(saved.blockedIngredients,['Tomate']);
 await click('add-ingredient');
 assert(modal.open);
 assert.match(modal.innerHTML,/Asociar a comidas/);
 const burger=saved.products.find(p=>p.name==='Americana doble');
 const f={id:'ingredient-form',values:[['name','Cebolla'],['unavailable','on'],['productIds',burger.id]],matches:s=>s==='form',classList:{contains:()=>false},querySelector:()=>({disabled:false})};
 await handlers.submit({target:f,preventDefault(){}});
 assert.equal(modal.open,false);
 assert(saved.stockIngredients.includes('Cebolla'));
 assert(saved.blockedIngredients.includes('Cebolla'));
 assert(saved.products.find(p=>p.id===burger.id).ingredients.includes('Cebolla'));
 assert.match(grid(),/data-value="Cebolla"/);
});
