import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import * as format from '../public/order-format.js';
import {seedCatalog} from '../server/catalog.mjs';

async function ownerPanel(origin) {
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const app={innerHTML:''},modal={addEventListener(){}},handlers={};let copied='';
 const document={querySelector(s){return s==='#app'?app:s==='#modal'?modal:s==='#toast'?{textContent:'',classList:{add(){},remove(){}}}:null;},addEventListener(event,fn){handlers[event]=fn;}};
 const u=new URL(origin);
 const ctx={...format,document,window:{addEventListener(){}},navigator:{clipboard:{writeText:async v=>{copied=v;}}},location:{origin:u.origin,protocol:u.protocol,hostname:u.hostname,search:'?admin=1'},URL,URLSearchParams,setInterval(){},setTimeout(){},clearTimeout(){},console,__seed:structuredClone(seedCatalog)};
 runInNewContext(source.replace(/^import[^\n]*\n/,'').replace(/\binit\(\);\s*$/,'')+'\n catalog=__seed;logged=true;renderAdmin();',ctx);
 return {html:app.innerHTML,async copy(){await handlers.click({target:{closest:()=>({dataset:{action:'copy-link'}})}});return copied;}};
}

test('el inicio del dueño muestra el enlace público sin ?admin=1',async()=>{
 const h=await ownerPanel('https://ejemplo-alotucu.example');
 assert.match(h.html,/Enlace de pedidos para clientes/);
 assert(h.html.indexOf('share-menu-card')<h.html.indexOf('admin-nav'));
 assert.match(h.html,/value="https:\/\/ejemplo-alotucu\.example\/"/);
 const wa=h.html.match(/href="(https:\/\/wa\.me\/\?text=[^"]+)"/)?.[1];
 assert(wa);const message=new URL(wa).searchParams.get('text');
 assert(message.includes('https://ejemplo-alotucu.example/'));assert(!message.includes('?admin=1'));
 assert.equal(await h.copy(),'https://ejemplo-alotucu.example/');
});
test('el enlace local tiene advertencia y no invita a compartirlo como público',async()=>{
 const h=await ownerPanel('http://localhost:5173');
 assert.match(h.html,/Modo de prueba/);assert.match(h.html,/Copiar enlace de prueba/);
 assert.match(h.html,/Una vez publicado en internet/);
 assert(!h.html.includes('Compartir por WhatsApp'));
 assert.equal(await h.copy(),'http://localhost:5173/');
});
