import {money,productLabel,customization,groupOrder,orderMessage,orderLabel,cashStatus,totalFor,ownerTotalMessage,ownerPaidMessage,ownerReadyMessage,ownerConversationMessage,shareMenuMessage,whatsappUrl} from './order-format.js?v=2.0.9';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const app=$('#app'),modal=$('#modal'),toastEl=$('#toast');
const admin=new URLSearchParams(location.search).has('admin');
let catalog=null,logged=false,tab='orders',query='',category='Todos',adminQuery='',stockQuery='',orders=[],cart=[],installEvent,toastTimer,activeEditor=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);
const copy=o=>JSON.parse(JSON.stringify(o));
// Usar WhatsApp Web directamente en PC; en celular abrir WhatsApp normal.
const isDesktop=()=>!!navigator.userAgent&&!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const wa=(phone,msg)=>whatsappUrl(phone,msg,isDesktop());
function waAnchor(phone,msg,label){
 return '<a class="btn wa" href="'+esc(wa(phone,msg))+'" target="_blank" rel="noopener">'+esc(label)+'</a>';
}
const customerLink=()=>location.origin+'/';
// The customer always receives the root of the current published site, not
// the private panel URL (?admin=1). Never present localhost as a public link.
function isPublicMenuLink(){
 const u=new URL(customerLink()),h=u.hostname.toLowerCase();
 return u.protocol==='https:'&&!/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|169\.254\.|0\.|\[)/.test(h)&&!h.endsWith('.local')&&!h.endsWith('.localhost');
}
function shareMenuCard(){
 const live=isPublicMenuLink(),link=customerLink();
 const shareText=shareMenuMessage(link);
 return '<section class="panel share-menu-card" aria-labelledby="share-menu-title"><div class="row wrap"><h2 id="share-menu-title">Enlace de pedidos para clientes</h2><span class="status '+(live?'good':'')+'">'+(live?'Enlace de la carta':'Modo de prueba')+'</span></div><p class="hint">'+(live?'Compartí este mismo enlace con tus clientes. Van a ver la carta y los productos disponibles, con los precios actualizados.':'Este enlace funciona solo en tu entorno de prueba. Una vez publicado en internet, acá va a aparecer el enlace que podrás compartir con cualquier cliente.')+'</p><div class="share-menu-controls"><input id="public-menu-link" readonly value="'+esc(link)+'" aria-label="Enlace de pedidos para clientes">'+buttons(live?'Copiar enlace':'Copiar enlace de prueba','copy-link','','secondary')+(live?waAnchor('',shareText,'Compartir por WhatsApp'):'')+'</div></section>';
}

const blocked=i=>catalog.blockedIngredients.some(b=>norm(b)===norm(i));
const available=p=>p.available&&!p.ingredients.some(blocked);
const categoryList=()=>[...new Set(catalog.products.map(p=>p.category))];
const fmtDate=(v)=>new Date(v).toLocaleString('es-AR',{timeZone:'America/Argentina/Tucuman',dateStyle:'short',timeStyle:'short'});
const buttons=(label,action,extra='',cls='')=>'<button type="button" data-action="'+action+'" '+extra+' class="'+cls+'">'+esc(label)+'</button>';
function notify(t){toastEl.textContent=t;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),3500);}
async function api(action,data){const r=await fetch('/api/pedidos?action='+encodeURIComponent(action),{method:data===undefined?'GET':'POST',headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),credentials:'same-origin',cache:'no-store'});let j;try{j=await r.json();}catch{throw Error('No pudimos conectar con el servidor.');}if(!r.ok){const e=Error(j.error||'No pudimos completar la operación.');e.status=r.status;throw e;}return j;}
function loadCart(){try{let x=JSON.parse(localStorage.getItem('alotucu-cart-v2')||'[]');if(Array.isArray(x))cart=x;}catch{}}
function saveCart(){try{localStorage.setItem('alotucu-cart-v2',JSON.stringify(cart));}catch{}}
function total(){return cart.reduce((s,i)=>s+i.qty*i.expectedUnit,0);}
function count(){return cart.reduce((s,i)=>s+i.qty,0);}
function head(isOwner=false){return '<header class="topbar"><div class="container"><a class="brand" href="/"><img src="/assets/icon-192.png" alt=""><span><b>A Lo Tucu</b><small>Delivery · Tucumán</small></span></a>'+ (isOwner?'<a class="text-link" href="/">Ver carta</a>':'<a class="text-link" href="?admin=1">Acceso al local</a>')+'</div></header>';}
function footer(){return '<footer class="footer container">A Lo Tucu · '+esc(catalog?.settings.address||'Diagonal Luis Agote 495')+' · <a href="?admin=1">Acceso al local</a></footer>';}
function showDialog(title,content,foot=''){modal.innerHTML='<div class="modal-head"><h2>'+esc(title)+'</h2><button type="button" data-action="close" aria-label="Cerrar">×</button></div>'+content+foot;if(!modal.open)modal.showModal();}
function closeDialog(){modal.close();modal.innerHTML='';activeEditor=null;}
modal.addEventListener('click',e=>{if(e.target===modal)closeDialog();});
function errorBox(e){notify(e.message||String(e));}
function renderCustomer(){
 if(!catalog)return;
 app.innerHTML=head()+'<section class="hero"><div class="container"><div class="hero-logo"><img src="/assets/logo-hd.png" alt="A Lo Tucu Delivery"></div><div class="hero-copy"><h1>La carta</h1><p>Elegí tus productos y envianos tu pedido por WhatsApp.</p><div class="hero-meta"><span>Horario: '+esc(catalog.settings.hours)+'</span><span>Retiro o envío con cadete</span></div><p class="hero-address">'+esc(catalog.settings.address)+'</p></div></div></section><main class="container layout"><section><div id="open-notice"></div><div class="menu-toolbar"><div class="search"><input type="search" id="search" placeholder="Buscar en la carta…" aria-label="Buscar comida" value="'+esc(query)+'"></div><nav class="tabs" id="categories" aria-label="Categorías"></nav></div><div id="products"></div></section><aside class="panel cart" id="cart"></aside></main><div class="mobile-cart" id="mobile-cart"></div>'+footer();
 renderMenu();renderCart();
}
function renderMenu(){
 const notice=$('#open-notice'),categories=$('#categories'),products=$('#products');if(!products)return;
 notice.innerHTML=catalog.settings.accepting?'':'<div class="notice error">En este momento el local no está tomando pedidos. Podés consultar la carta.</div>';
 const cats=['Todos',...categoryList()];if(!cats.includes(category))category='Todos';
 categories.innerHTML=cats.map(c=>buttons(c,'category','data-value="'+esc(c)+'"',c===category?'active':'')).join('');
 const matches=catalog.products.filter(p=>(category==='Todos'||p.category===category)&&norm(p.name+' '+p.category+' '+p.desc).includes(norm(query)));
 if(!matches.length){products.innerHTML='<div class="empty">No encontramos productos con esa búsqueda.</div>';return;}
 products.innerHTML=categoryList().filter(c=>matches.some(p=>p.category===c)).map(c=>'<section class="category-group"><h2>'+esc(c)+'</h2><div class="product-list">'+matches.filter(p=>p.category===c).map(p=>{
 const enabled=available(p)&&catalog.settings.accepting;return '<article class="product '+(available(p)?'':'unavailable')+'"><div class="product-copy"><div class="row"><h3>'+esc(p.name)+'</h3>'+(!available(p)?'<span class="status bad">Agotado</span>':'')+'</div>'+(p.desc?'<p>'+esc(p.desc)+'</p>':'')+'</div><div class="product-bottom"><div class="price-list">'+p.variants.map(v=>'<div>'+(p.variants.length>1?'<small>'+esc(v.name)+'</small>':'')+'<span class="money">'+money(v.price)+'</span></div>').join('')+'</div>'+buttons('Agregar +','product','data-id="'+esc(p.id)+'" '+(!enabled?'disabled':''))+'</div></article>';
 }).join('')+'</div></section>').join('');
}
function itemOptions(i){const a=[];if(i.variant&&i.variant!=='Porción')a.push(i.variant);a.push(...customization(i,{includeDefault:true}).map(([l,v])=>l+': '+v));return a.join(' · ');}
function detailsHTML(i){return customization(i,{includeDefault:true}).map(([l,v])=>'<small class="custom-detail"><b>'+esc(l)+':</b> '+esc(v)+'</small>').join('');}
function cartHTML(){return '<header class="row"><h2>Tu pedido</h2><span class="status">'+count()+' unidades</span></header>'+(cart.length?cart.map(i=>'<div class="cart-row"><div class="row"><b>'+esc(i.name)+'</b><b class="money">'+money(i.expectedUnit*i.qty)+'</b></div><small class="muted">'+esc(i.variant==='Porción'?'':i.variant)+'</small>'+detailsHTML(i)+'<div class="row" style="margin-top:8px"><div class="qty">'+buttons('−','qty','data-id="'+esc(i.lineId)+'" data-delta="-1"')+'<b>'+i.qty+'</b>'+buttons('+','qty','data-id="'+esc(i.lineId)+'" data-delta="1"')+'</div>'+'<div class="row cart-edit">'+buttons('Editar','edit-line','data-id="'+esc(i.lineId)+'"','secondary small-btn')+buttons('Quitar','remove','data-id="'+esc(i.lineId)+'"','secondary small-btn')+'</div>'+'</div></div>').join('')+'<div class="cart-total"><div class="row"><b>Subtotal</b><strong class="money">'+money(total())+'</strong></div><p class="hint">Envío a confirmar por el local.</p>'+buttons('Completar pedido','checkout',catalog.settings.accepting?'':'disabled')+'</div>':'<div class="empty">Tu carrito está vacío. Agregá lo que quieras comer.</div>');}
function renderCart(){const c=$('#cart'),m=$('#mobile-cart');if(c)c.innerHTML=cartHTML();if(m)m.innerHTML='<div><small class="muted">'+count()+' unidades</small><br><strong class="money">'+money(total())+'</strong></div>'+buttons('Ver pedido','mobile-cart',cart.length?'':'disabled');if(modal.open&&modal.dataset.kind==='cart')$('.modal-body',modal).innerHTML=cartHTML();}
function sauceOptions(p){if(Array.isArray(p.sauceOptions))return p.sauceOptions;return [...new Set([...(p.aderezos&&p.ingredients.some(x=>norm(x)==='aderezo')?['Mayonesa','Savora']:[]),...p.ingredients.filter(x=>['mayonesa','barbacoa'].includes(norm(x)))])];}
function unitModel(p,i={}){i=i??{};return {variantId:i.variantId||p.variants[0].id,removed:i.removed||[],spicy:i.spicy||'sin',removedSauces:i.removedSauces||[],removeAllSauces:i.removeAllSauces===true,extraIds:i.extraIds||[],note:i.note||''};}
function unitHTML(p,index,model,individual){
 const x=unitModel(p,model),sauces=sauceOptions(p);
 const ingredients=p.ingredients.filter(i=>!sauces.includes(i)&&norm(i)!=='aderezo');
 const ex=catalog.extras.filter(e=>e.available&&p.extraIds.includes(e.id)&&!blocked(e.name));
 const yes=(v)=>v?' checked':'';
 const name=n=>n+'-'+index;
 return '<fieldset class="unit-editor" data-unit="'+index+'"><legend>'+(individual?'Unidad '+(index+1):'Preparación')+'</legend>'+
 '<div><div class="section-title">Presentación</div><div class="choice-set">'+p.variants.map((v,i)=>'<label class="choice"><span><input type="radio" name="'+name('variant')+'" value="'+esc(v.id)+'"'+yes(v.id===x.variantId)+'> '+esc(v.name)+'</span><span class="money">'+money(v.price)+'</span></label>').join('')+'</div></div>'+
 (ingredients.length?'<div><div class="section-title">Ingredientes que NO querés</div><div class="check-grid">'+ingredients.map(i=>'<label class="check"><input type="checkbox" name="'+name('removed')+'" value="'+esc(i)+'"'+yes(x.removed.includes(i))+'> Sin '+esc(i.toLowerCase())+'</label>').join('')+'</div><small class="hint">Sin marcar significa que se prepara como viene en la carta.</small></div>':'')+
 (p.spicy?'<div><div class="section-title">Ají</div><div class="check-grid"><label class="check"><input type="radio" name="'+name('spicy')+'" value="sin"'+yes(x.spicy==='sin')+'> Sin ají</label><label class="check"><input type="radio" name="'+name('spicy')+'" value="con"'+yes(x.spicy==='con')+'> Con ají</label></div></div>':'')+
 (sauces.length?'<div><div class="section-title">¿Qué aderezos querés quitar?</div><div class="check-grid"><label class="check"><input type="checkbox" name="'+name('all-sauces')+'" value="1"'+yes(x.removeAllSauces)+'> Sin aderezos</label>'+sauces.map(s=>'<label class="check"><input type="checkbox" name="'+name('removed-sauce')+'" value="'+esc(s)+'"'+yes(!x.removeAllSauces&&x.removedSauces.includes(s))+'> Sin '+esc(s.toLowerCase())+'</label>').join('')+'</div><small class="hint">Si no marcás ninguno, quedan los aderezos habituales.</small></div>':'')+
 (ex.length?'<div><div class="section-title">Agregados extras</div><div class="choice-set">'+ex.map(e=>'<label class="choice"><span><input type="checkbox" name="'+name('extra')+'" value="'+esc(e.id)+'"'+yes(x.extraIds.includes(e.id))+'> '+esc(e.name)+'</span><span class="money">+'+money(e.price)+'</span></label>').join('')+'</div></div>':'')+
 '<label class="field">Indicaciones para '+(individual?'esta unidad':'el producto')+' (opcional)<textarea name="'+name('note')+'" maxlength="200" placeholder="Indicá qué otra cosa querés quitar o cómo prepararlo.">'+esc(x.note)+'</textarea></label></fieldset>';
}
function readUnit(f,index,p){const d=new FormData(f);const name=n=>n+'-'+index;return unitModel(p,{variantId:d.get(name('variant')),removed:d.getAll(name('removed')),spicy:d.get(name('spicy')),removedSauces:d.getAll(name('removed-sauce')),removeAllSauces:d.has(name('all-sauces')),extraIds:d.getAll(name('extra')),note:String(d.get(name('note'))||'').trim()});}
function productDialog(id,editId=''){
 const p=catalog.products.find(p=>p.id===id);if(!p||!available(p)||!catalog.settings.accepting)return notify('Producto no disponible.');
 const old=editId?cart.find(i=>i.lineId===editId):null,qty=old?.qty||1;
 modal.dataset.kind='product';showDialog(productLabel(p),'<form id="product-form" data-id="'+esc(p.id)+'" data-edit-id="'+esc(editId)+'"><div class="modal-body"><p class="muted product-desc">'+esc(p.desc)+'</p><div class="quantity-control"><label for="product-qty">¿Cuántas unidades?</label><div class="stepper">'+buttons('−','product-qty','data-delta="-1"','secondary')+'<input id="product-qty" type="number" name="qty" min="1" max="30" step="1" value="'+qty+'" required aria-label="Cantidad">'+buttons('+','product-qty','data-delta="1"','secondary')+'</div></div><div id="unit-mode" '+(qty>1?'':'hidden')+'><div class="section-title">¿Cómo querés prepararlas?</div><div class="choice-set"><label class="choice"><span><input type="radio" name="unit-mode" value="single" checked> Todas iguales</span></label><label class="choice"><span><input type="radio" name="unit-mode" value="individual"> Una por una (diferentes)</span></label></div></div><div id="unit-editors" class="unit-editors">'+unitHTML(p,0,old,false)+'</div></div><div class="modal-footer"><button type="submit" id="add-product">'+(old?'Guardar cambios':'Agregar al pedido')+'</button></div></form>');
 // For new orders, choosing 2+ defaults to per-unit customization. Existing grouped lines stay grouped.
 const f=$('#product-form');f.dataset.lastQty=String(qty);f.dataset.lastMode='single';updateProductTotal(f);
}
function syncUnits(f,autoMode=false){
 const p=catalog.products.find(p=>p.id===f.dataset.id);if(!p)return;
 const n=Number(f.elements.qty.value);if(!Number.isInteger(n)||n<1||n>30)return;
 const old=$$('.unit-editor',f).map((_,i)=>readUnit(f,i,p));
 if(autoMode&&Number(f.dataset.lastQty)===1&&n>1)f.querySelector('[name="unit-mode"][value="individual"]').checked=true;
 if(n===1)f.querySelector('[name="unit-mode"][value="single"]').checked=true;
 $('#unit-mode',f).hidden=n===1;
 const mode=new FormData(f).get('unit-mode');const individual=mode==='individual'&&n>1;
 $('#unit-editors',f).innerHTML=Array.from({length:individual?n:1},(_,i)=>unitHTML(p,i,old[i]||old[0],individual)).join('');
 f.dataset.lastQty=String(n);f.dataset.lastMode=mode;updateProductTotal(f);
}
function getSelections(f){
 const p=catalog.products.find(p=>p.id===f.dataset.id);const qty=Number(f.elements.qty.value);
 if(!p||!Number.isInteger(qty)||qty<1||qty>30)throw Error('Ingresá una cantidad de 1 a 30.');
 const individual=qty>1&&new FormData(f).get('unit-mode')==='individual';
 const expectedCount=individual?qty:1;
 if($$('.unit-editor',f).length!==expectedCount)syncUnits(f,true);
 return Array.from({length:expectedCount},(_,i)=>{
   const x=readUnit(f,i,p);const v=p.variants.find(v=>v.id===x.variantId);if(!v)throw Error('Elegí la presentación.');
   const extras=catalog.extras.filter(e=>x.extraIds.includes(e.id));const expectedUnit=v.price+extras.reduce((s,e)=>s+e.price,0);
   return {lineId:uid(),productId:p.id,name:productLabel(p),variantId:v.id,variant:v.name,qty:individual?1:qty,expectedUnit,removed:x.removed,spicy:p.spicy?x.spicy:'',removedSauces:x.removeAllSauces?[]:x.removedSauces,removeAllSauces:x.removeAllSauces,extraIds:x.extraIds,extras,note:x.note};
 });
}
function updateProductTotal(f){try{const selected=getSelections(f);const label=f.dataset.editId?'Guardar cambios':'Agregar al pedido';$('#add-product').textContent=label+' · '+money(selected.reduce((s,i)=>s+i.expectedUnit*i.qty,0));}catch{}}
function checkout(){if(!cart.length)return;if(!catalog.settings.accepting)return notify('El local no está tomando pedidos.');modal.dataset.kind='checkout';showDialog('Completá tu pedido','<form id="checkout-form"><div class="modal-body"><label class="field">Nombre y apellido <input name="name" required maxlength="100" autocomplete="name" placeholder="Tu nombre completo"></label><label class="field">Tu WhatsApp <input name="phone" required inputmode="tel" autocomplete="tel" placeholder="381 123 4567" maxlength="25"><small>Con código de área, sin 0 ni 15. Permite al local confirmar el pedido.</small></label><div><div class="section-title">¿Cómo lo recibís?</div><div class="choice-set"><label class="choice"><span><input type="radio" name="delivery" value="delivery" checked> Envío con cadete</span></label><label class="choice"><span><input type="radio" name="delivery" value="pickup"> Retiro en el local</span></label></div></div><div id="delivery-fields" class="col"><label class="field">Calle y altura <input name="address" required maxlength="200" autocomplete="street-address" placeholder="Ej. Calle 123"></label><label class="field">Barrio <input name="district" required maxlength="100" placeholder="Tu barrio"></label><label class="field">Referencias (opcional) <input name="reference" maxlength="200" placeholder="Entre calles, color del portón…"></label><p class="hint">El local te confirmará el costo de envío.</p></div><div id="pickup-fields" class="notice good" hidden>Retirá en '+esc(catalog.settings.address)+'. Sin costo de envío.</div><div><div class="section-title">Forma de pago</div><div class="choice-set"><label class="choice"><span><input type="radio" name="payment" value="cash" checked> Efectivo</span></label><label class="choice"><span><input type="radio" name="payment" value="transfer"> Transferencia</span></label></div></div><label id="cash-field" class="field">¿Con cuánto vas a pagar? (opcional)<input name="cash" inputmode="numeric" maxlength="30" placeholder="Ej. 15000"><small>Si pedís envío, este monto es orientativo hasta que el local confirme el costo. Podés dejarlo en blanco y confirmarlo después.</small></label><div id="transfer-field" class="notice" hidden>Esperá la confirmación del total y enviá el comprobante por WhatsApp.</div><label class="field">Observaciones generales <textarea name="notes" maxlength="200" placeholder="Opcional"></textarea></label><div class="row separator"><b>Subtotal</b><b class="money">'+money(total())+'</b></div><p class="hint">Al continuar se guarda el pedido para que el local lo consulte. Luego enviá el mensaje de WhatsApp para confirmarlo.</p></div><div class="modal-footer"><button type="submit">Continuar a WhatsApp</button></div></form>');}
function successOrder(o){modal.dataset.kind='success';const msg=orderMessage(o);showDialog('¡Pedido preparado!','<div class="modal-body"><div class="notice good">Último paso: enviá el mensaje en WhatsApp. El local lo confirmará.</div><p><b>'+esc(orderLabel(o))+'</b></p><p>Subtotal: <b>'+money(o.data.subtotal)+'</b></p></div>','<div class="modal-footer">'+waAnchor(catalog.settings.phone,msg,'Enviar pedido por WhatsApp')+'</div>');}
function loginPage(recover=false){app.innerHTML=head(true)+'<main class="container"><section class="panel login-box col"><img src="/assets/logo-hd.png" alt="A Lo Tucu"><div class="col"><h2>'+(recover?'Recuperar acceso':'Acceso al local')+'</h2><p class="muted">'+(recover?'Ingresá la contraseña de respaldo y elegí una nueva.':'Ingresá tu contraseña para gestionar la carta y los pedidos.')+'</p></div><form id="'+(recover?'recover-form':'login-form')+'" class="col"><label class="field">'+(recover?'Contraseña de respaldo':'Contraseña')+'<input type="password" name="password" autocomplete="'+(recover?'off':'current-password')+'" required maxlength="128"></label>'+(recover?'<label class="field">Nueva contraseña<input type="password" name="newPassword" autocomplete="new-password" required minlength="8" maxlength="128"></label>':'')+'<button type="submit">'+(recover?'Restablecer contraseña':'Ingresar')+'</button></form>'+buttons(recover?'Volver al ingreso':'Olvidé mi contraseña',recover?'login-page':'recover-page','','secondary')+'<a class="btn secondary" href="/">Volver al menú</a></section></main>';}
function renderAdmin(){if(!logged)return loginPage();app.innerHTML=head(true)+'<main class="container admin-content"><div class="row admin-head"><div><h1 style="font-size:2rem">Panel del local</h1><p class="muted">Gestioná la carta y completá los pedidos.</p></div><div class="row wrap">'+buttons('Instalar app','install','','secondary')+buttons('Salir','logout','','dark')+'</div></div>'+shareMenuCard()+'<nav class="admin-nav" aria-label="Módulos">'+[['orders','Pedidos'],['products','Productos'],['stock','Disponibilidad'],['extras','Agregados'],['settings','Configuración']].map(([t,n])=>buttons(n,'tab','data-value="'+t+'"',tab===t?'active':'')).join('')+'</nav><div id="admin-view"></div></main>'+footer();renderAdminView();}
function renderAdminView(){const root=$('#admin-view');if(!root)return;
 if(tab==='orders'){root.innerHTML='<div class="row wrap" style="margin-bottom:14px"><div><h2>Pedidos recibidos</h2><p class="hint">Comprobá que el cliente haya enviado el mensaje por WhatsApp antes de preparar.</p></div>'+buttons('Actualizar','refresh-orders','','secondary')+'</div><div id="order-list"></div>';renderOrders();}
 if(tab==='products'){root.innerHTML='<div class="row wrap" style="margin-bottom:12px"><div><h2>Productos de la carta</h2><p class="hint">Los cambios se guardan en línea y aparecen en el menú del cliente.</p></div>'+'<div class="row wrap">'+buttons('Restaurar carta original','restore-catalog','','secondary')+buttons('+ Nuevo producto','edit-product')+'</div></div>'+(catalog.revision!==2?'<div class="notice">Esta carta conserva cambios de una versión anterior. Si querés usar los ingredientes y precios originales corregidos, seleccioná Restaurar carta original.</div>':'')+'<input type="search" id="admin-search" value="'+esc(adminQuery)+'" placeholder="Buscar por nombre o categoría…"><div class="admin-list" style="margin-top:14px" id="admin-products"></div>';renderAdminProducts();}
 if(tab==='stock'){root.innerHTML='<div class="panel col"><div class="row wrap"><div><h2>Recepción de pedidos</h2><p class="hint">Cerrá temporalmente la carta sin eliminar productos.</p></div>'+buttons(catalog.settings.accepting?'Pausar pedidos':'Reanudar pedidos','toggle-open','',''+(catalog.settings.accepting?'danger':''))+'</div><span class="status '+(catalog.settings.accepting?'good':'bad')+'">'+(catalog.settings.accepting?'Tomando pedidos':'Pedidos pausados')+'</span></div><div class="panel col" style="margin-top:12px"><h2>Ingredientes disponibles</h2><p class="hint">Si te quedás sin molida, tocá “Molida”. Todos los productos que la usan quedarán agotados hasta que la reactives. Los agregados con el mismo nombre también se ocultan.</p><input id="stock-search" type="search" placeholder="Buscar ingrediente…" value="'+esc(stockQuery)+'"><div class="stock-grid" id="stock-grid"></div></div>';renderStock();}
 if(tab==='extras'){root.innerHTML='<div class="row wrap" style="margin-bottom:12px"><div><h2>Agregados extras</h2><p class="hint">Crealos aquí y seleccioná en qué productos aparecen al editar cada producto.</p></div>'+buttons('+ Nuevo agregado','edit-extra')+'</div><div class="admin-list">'+(catalog.extras.length?catalog.extras.map(e=>'<div class="admin-item"><div><b>'+esc(e.name)+'</b> · <span class="money">'+money(e.price)+'</span> <span class="status '+(e.available&&!blocked(e.name)?'good':'bad')+'">'+(e.available&&!blocked(e.name)?'Disponible':'Agotado')+'</span></div><div class="admin-actions">'+buttons('Editar','edit-extra','data-id="'+esc(e.id)+'"','secondary')+buttons(e.available?'Agotar':'Activar','toggle-extra','data-id="'+esc(e.id)+'"','secondary')+buttons('Eliminar','delete-extra','data-id="'+esc(e.id)+'"','danger')+'</div></div>').join(''):'<div class="empty">No hay agregados.</div>')+'</div>';}
 if(tab==='settings'){root.innerHTML='<div class="grid2"><section class="panel col"><h2>Datos del local</h2><form id="settings-form" class="col"><label class="field">Dirección<input name="address" required value="'+esc(catalog.settings.address)+'"></label><label class="field">Horarios de atención<input name="hours" required value="'+esc(catalog.settings.hours)+'"></label><p class="hint">WhatsApp: +54 9 3815 30-8444</p><button type="submit">Guardar datos</button></form></section><section class="panel col"><h2>Seguridad</h2><form id="password-form" class="col"><label class="field">Contraseña actual<input type="password" name="currentPassword" required autocomplete="current-password"></label><label class="field">Nueva contraseña<input type="password" name="newPassword" required minlength="8" autocomplete="new-password"></label><label class="field">Nueva contraseña de respaldo (opcional)<input type="password" name="newRecovery" minlength="8" autocomplete="new-password"><small>Si queda vacía, se conserva la actual. No la compartas con clientes.</small></label><button type="submit">Cambiar contraseña</button></form></section></div>';}
}
function renderAdminProducts(){const root=$('#admin-products');if(!root)return;const list=catalog.products.filter(p=>norm(p.name+' '+p.category).includes(norm(adminQuery)));root.innerHTML=list.map(p=>'<div class="admin-item"><div><b>'+esc(p.name)+'</b> <span class="status '+(available(p)?'good':'bad')+'">'+(available(p)?'Disponible':'Agotado')+'</span><small class="muted">'+esc(p.category)+' · '+p.variants.map(v=>esc(v.name)+': '+money(v.price)).join(' / ')+'</small>'+(!available(p)&&p.available?'<small class="muted">Falta: '+esc(p.ingredients.filter(blocked).join(', '))+'</small>':'')+'</div><div class="admin-actions">'+buttons('Editar','edit-product','data-id="'+esc(p.id)+'"','secondary')+buttons(p.available?'Agotar':'Activar','toggle-product','data-id="'+esc(p.id)+'"','secondary')+buttons('Eliminar','delete-product','data-id="'+esc(p.id)+'"','danger')+'</div></div>').join('')||'<div class="empty">No hay productos que coincidan.</div>';}
function renderStock(){const root=$('#stock-grid');if(!root)return;const imgs=[...new Set([...catalog.products.flatMap(p=>p.ingredients),...catalog.extras.map(e=>e.name),...catalog.blockedIngredients])].filter(i=>norm(i).includes(norm(stockQuery))).sort((a,b)=>a.localeCompare(b,'es'));root.innerHTML=imgs.map(i=>'<button type="button" class="'+(blocked(i)?'off':'')+'" data-action="toggle-ingredient" data-value="'+esc(i)+'"><span>'+esc(i)+'</span><span class="status '+(blocked(i)?'bad':'good')+'">'+(blocked(i)?'Agotado':'Disponible')+'</span></button>').join('')||'<p class="muted">Sin coincidencias.</p>';}
function orderLink(o,message,label){return waAnchor(o.data.phone,message,label+' ↗');}
function cashPanel(o){
 const cash=cashStatus(o.data);
 if(cash.kind==='transfer')return '';
 const amount=cash.amount===null?'A confirmar':money(cash.amount);
 if(cash.kind==='pending')return '<div class="row cash-compact"><span>Efectivo indicado</span><b>'+esc(amount)+'</b></div>';
 const form='<form class="cash-form col" data-id="'+esc(o.id)+'"><label class="field">Monto confirmado por el cliente ($)<input name="cash" inputmode="numeric" maxlength="30" value="'+esc(cash.kind==='insufficient'||cash.kind==='unknown'?'':cash.amount??'')+'" placeholder="Ej. 12000"></label><button class="secondary" type="submit">Guardar monto</button></form>';
 if(cash.kind==='insufficient'||cash.kind==='unknown'){
  const detail=cash.kind==='insufficient'?'Faltan '+money(cash.missing)+' · Efectivo indicado: '+amount:'El cliente aún no indicó con cuánto paga.';
  return '<section class="notice '+(cash.kind==='insufficient'?'error':'')+' cash-correction"><b>'+esc(detail)+'</b><p class="hint">Consultá al cliente y guardá el monto nuevo.</p>'+form+'</section>';
 }
 const detail=cash.kind==='exact'?'Paga justo':'Vuelto: '+money(cash.change);
 return '<details class="cash-compact"><summary>Efectivo: '+esc(amount)+' · '+esc(detail)+' <span class="cash-edit-label">Editar</span></summary>'+form+'</details>';
}
function renderOrders(){const root=$('#order-list');if(!root)return;root.innerHTML=orders.length?'<div class="admin-order-grid">'+orders.map(o=>{const d=o.data,code=orderLabel(o),tot=totalFor(d),cash=cashStatus(d),transfer=d.payment==='transfer';
const confirmMsg=ownerTotalMessage(o);
return '<article class="panel order"><div class="row"><h3>'+esc(code)+' · '+esc(d.name)+'</h3><span class="status '+(d.paid?'good':'')+'">'+(d.paid?'Pago confirmado':transfer?'Transferencia':'Efectivo')+'</span></div><small class="muted">'+esc(fmtDate(o.created_at))+' · +'+esc(d.phone)+'</small><div class="order-details">'+groupOrder(d.items).map(g=>{let n=0;return '<div class="order-group"><div class="row"><b>'+g.qty+' × '+esc(g.name)+(g.variant&&g.variant!=='Porción'?' · '+esc(g.variant):'')+'</b><b class="money">'+money(g.total)+'</b></div>'+g.lines.map(i=>{const start=n+1;n+=i.qty;return '<div class="order-unit"><b>'+esc(g.qty===1?'Preparación':i.qty===1?'Unidad '+start:'Unidades '+start+' a '+n)+' · '+money(i.qty*i.unitPrice)+'</b>'+detailsHTML(i)+'</div>';}).join('')+'</div>';}).join('')+'</div><p><b>'+(d.delivery==='pickup'?'Retira en el local':'Envío con cadete')+'</b><br>'+esc(d.delivery==='pickup'?catalog.settings.address:d.address+' · '+d.district+(d.reference?' · '+d.reference:''))+'</p>'+(d.notes?'<small>Observaciones: '+esc(d.notes)+'</small>':'')+'<div class="row"><span>Subtotal</span><b>'+money(d.subtotal)+'</b></div>'+(d.delivery==='delivery'?'<form class="shipping-form col" data-id="'+esc(o.id)+'"><label class="field">Costo de envío ($)<input name="shipping" type="number" min="0" max="100000000" step="1" required value="'+(d.shipping??'')+'" placeholder="Ej. 1000"></label><button class="secondary" type="submit">Guardar costo de envío</button></form>':'')+'<div class="row separator"><b>Total</b><strong class="money">'+(tot===null?'A confirmar':money(tot))+'</strong></div>'+cashPanel(o)+'<div class="order-actions">'+(tot===null?'<div class="notice">Guardá el costo del envío para generar el mensaje con el total.</div>':orderLink(o,confirmMsg,transfer&&!d.paid?'Enviar total y pedir comprobante':cash.kind==='insufficient'||cash.kind==='unknown'?'Enviar total y consultar efectivo':'Enviar total'))+(transfer&&tot!==null?(d.paid?orderLink(o,ownerPaidMessage(o),'Avisar pago recibido'):buttons('Verifiqué el pago · confirmar','mark-paid','data-id="'+esc(o.id)+'"','secondary')):'')+orderLink(o,ownerReadyMessage(o,catalog.settings.address),d.delivery==='pickup'?'Avisar listo para retirar':'Avisar que va el cadete')+orderLink(o,ownerConversationMessage(o),'Abrir conversación')+buttons('Quitar pedido del panel','delete-order','data-id="'+esc(o.id)+'"','danger')+'</div></article>';}).join('')+'</div>':'<div class="panel empty">Todavía no hay pedidos. Compartí el menú para empezar a recibirlos.</div>';}
async function loadOrders(){try{orders=await api('orders');renderOrders();}catch(e){if(e.status===401){logged=false;renderAdmin();}else errorBox(e);}}
async function saveCatalog(next){catalog=await api('catalog',{catalog:next});renderAdminView();notify('Cambios guardados.');}
function editor(id){const p=id?copy(catalog.products.find(x=>x.id===id)):{id:uid(),category:'',name:'',desc:'',ingredients:[],variants:[{id:uid(),name:'Porción',price:0}],extraIds:[],available:true,spicy:false,sauceOptions:[],aderezos:false};if(!p)return;activeEditor=p;modal.dataset.kind='editor';showDialog(id?'Editar producto':'Nuevo producto','<form id="product-editor"><div class="modal-body"><div class="grid2"><label class="field">Nombre<input name="name" required maxlength="100" value="'+esc(p.name)+'" placeholder="Ej. Lomo especial"></label><label class="field">Categoría<input name="category" list="cat-list" required maxlength="60" value="'+esc(p.category)+'" placeholder="Elegir o escribir una nueva"><datalist id="cat-list">'+categoryList().map(c=>'<option value="'+esc(c)+'"></option>').join('')+'</datalist></label></div><label class="field">Descripción<textarea name="desc" maxlength="500">'+esc(p.desc)+'</textarea></label><div><div class="section-title">Presentaciones y precios</div><div id="variant-rows" class="col">'+p.variants.map(variantHTML).join('')+'</div><button type="button" data-action="add-variant" class="secondary small-btn" style="margin-top:8px">+ Otra presentación</button><p class="hint">Ejemplo: Entera $9.000 / Media pizza $4.500.</p></div><label class="field">Ingredientes (separados por comas)<textarea name="ingredients" placeholder="Jamón, queso, huevo…">'+esc(p.ingredients.join(', '))+'</textarea><small>Escribí los ingredientes que correspondan. Cada uno aparecerá como opción para quitar.</small></label><div><div class="section-title">Agregados ofrecidos</div><div class="check-grid">'+catalog.extras.map(e=>'<label class="check"><input type="checkbox" name="extraIds" value="'+esc(e.id)+'" '+(p.extraIds.includes(e.id)?'checked':'')+'> '+esc(e.name)+' '+money(e.price)+'</label>').join('')+'</div><small class="hint">Creá nuevos agregados desde la sección Agregados.</small></div><div class="choice-set"><label class="check"><input type="checkbox" name="spicy" '+(p.spicy?'checked':'')+'> Ofrecer con ají / sin ají</label><label class="field">Aderezos que trae (separados por comas)<input name="sauceOptions" maxlength="300" placeholder="Ej. Mayonesa, Savora" value="'+esc(sauceOptions(p).join(', '))+'"><small>Solo se podrán quitar estos aderezos. Dejá vacío si no corresponden al producto.</small></label><label class="check"><input type="checkbox" name="available" '+(p.available?'checked':'')+'> Producto disponible</label></div></div><div class="modal-footer"><button type="submit">Guardar producto</button></div></form>');}
function variantHTML(v){return '<div class="variant-row" data-variant-id="'+esc(v.id)+'"><input name="variant-name" aria-label="Nombre de presentación" required maxlength="60" value="'+esc(v.name)+'" placeholder="Entera"><input name="variant-price" aria-label="Precio en pesos" type="number" min="1" max="100000000" step="1" required value="'+(v.price||'')+'" placeholder="Precio"><button class="danger" type="button" data-action="remove-variant" aria-label="Quitar presentación">×</button></div>';}
function extraEditor(id){const e=id?catalog.extras.find(x=>x.id===id):{id:uid(),name:'',price:0,available:true};modal.dataset.kind='extra';showDialog(id?'Editar agregado':'Nuevo agregado','<form id="extra-form" data-id="'+esc(e.id)+'"><div class="modal-body"><label class="field">Nombre<input name="name" required maxlength="80" value="'+esc(e.name)+'"></label><label class="field">Precio ($)<input name="price" type="number" required min="0" max="100000000" step="1" value="'+(e.price||'')+'"></label><label class="check"><input type="checkbox" name="available" '+(e.available?'checked':'')+'> Disponible</label></div><div class="modal-footer"><button type="submit">Guardar agregado</button></div></form>');}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el||el.disabled)return;const action=el.dataset.action,id=el.dataset.id,value=el.dataset.value;
 try{
  if(action==='close'){closeDialog();return;}
  if(action==='category'){category=value;renderMenu();return;}
  if(action==='product'){productDialog(id);return;}
  if(action==='edit-line'){const line=cart.find(i=>i.lineId===id);if(line)productDialog(line.productId,line.lineId);return;}
  if(action==='product-qty'){const f=$('#product-form');if(f){f.elements.qty.value=String(Math.max(1,Math.min(30,(Number(f.elements.qty.value)||1)+Number(el.dataset.delta))));syncUnits(f,true);}return;}
  if(action==='mobile-cart'){modal.dataset.kind='cart';showDialog('Tu carrito','<div class="modal-body">'+cartHTML()+'</div>');return;}
  if(action==='qty'||action==='remove'){const line=cart.find(i=>i.lineId===id);if(!line)return;if(action==='remove')cart=cart.filter(i=>i.lineId!==id);else{line.qty=Math.max(0,Math.min(30,line.qty+Number(el.dataset.delta)));if(!line.qty)cart=cart.filter(i=>i.lineId!==id);}saveCart();renderCart();return;}
  if(action==='checkout'){checkout();return;}
  if(action==='login-page'){loginPage();return;}if(action==='recover-page'){loginPage(true);return;}
  if(!admin||!logged)return;
  if(action==='tab'){tab=value;renderAdmin();if(tab==='orders')await loadOrders();return;}
  if(action==='refresh-orders'){await loadOrders();notify('Pedidos actualizados.');return;}
  if(action==='copy-link'){try{await navigator.clipboard.writeText(customerLink());notify(isPublicMenuLink()?'Enlace copiado.':'Enlace de prueba copiado.');}catch{const field=$('#public-menu-link');if(field){field.focus();field.select();}notify('El enlace está seleccionado. Copialo desde el campo.');}return;}
  if(action==='install'){if(installEvent){await installEvent.prompt();await installEvent.userChoice;installEvent=null;}else{modal.dataset.kind='install';showDialog('Instalar A Lo Tucu','<div class="modal-body"><p><b>Android / Chrome:</b> abrí el menú ⋮ y elegí Instalar aplicación o Agregar a pantalla de inicio.</p><p><b>iPhone / Safari:</b> tocá Compartir y Agregar a pantalla de inicio.</p><p><b>Computadora:</b> buscá el icono de instalación en la barra de direcciones o en el menú del navegador.</p><p class="hint">También podés usar este panel directamente desde el enlace. No es obligatorio instalarlo.</p></div>');}return;}
  if(action==='logout'){await api('logout',{});logged=false;loginPage();return;}
  if(action==='edit-product'){editor(id);return;}
  if(action==='restore-catalog'){if(!confirm('¿Restaurar productos, precios, ingredientes y agregados de la carta original? Se reemplazan tus cambios de carta. Los pedidos, contraseñas y datos del local se conservan.'))return;catalog=await api('restore-catalog',{confirm:true});renderAdminView();notify('Carta original restaurada.');return;}
  if(action==='add-variant'){$('#variant-rows').insertAdjacentHTML('beforeend',variantHTML({id:uid(),name:'',price:0}));return;}
  if(action==='remove-variant'){if($$('.variant-row',modal).length>1)el.closest('.variant-row').remove();else notify('Debe quedar al menos una presentación.');return;}
  if(action==='edit-extra'){extraEditor(id);return;}
  if(action==='mark-paid'){
   if(!confirm('¿Verificaste que la transferencia ingresó?'))return;
   const o=await api('order-update',{id,paid:true});orders=orders.map(x=>x.id===id?o:x);renderOrders();notify('Pago confirmado. Ahora podés avisar al cliente.');return;
  }
  if(action==='delete-order'){if(!confirm('¿Quitar este pedido del panel? El chat de WhatsApp no se elimina.'))return;await api('order-delete',{id});orders=orders.filter(x=>x.id!==id);renderOrders();notify('Pedido quitado.');return;}
  const next=copy(catalog);
  if(action==='toggle-product'){const p=next.products.find(x=>x.id===id);p.available=!p.available;await saveCatalog(next);return;}
  if(action==='delete-product'){if(!confirm('¿Eliminar este producto de la carta?'))return;next.products=next.products.filter(p=>p.id!==id);await saveCatalog(next);return;}
  if(action==='toggle-extra'){const x=next.extras.find(x=>x.id===id);x.available=!x.available;await saveCatalog(next);return;}
  if(action==='delete-extra'){if(!confirm('¿Eliminar este agregado? Se quitará de todos los productos.'))return;next.extras=next.extras.filter(x=>x.id!==id);next.products.forEach(p=>p.extraIds=p.extraIds.filter(x=>x!==id));await saveCatalog(next);return;}
  if(action==='toggle-ingredient'){if(blocked(value))next.blockedIngredients=next.blockedIngredients.filter(b=>norm(b)!==norm(value));else next.blockedIngredients.push(value);await saveCatalog(next);return;}
  if(action==='toggle-open'){next.settings.accepting=!next.settings.accepting;await saveCatalog(next);return;}
 }catch(err){errorBox(err);}
});
document.addEventListener('input',e=>{
 if(e.target.id==='search'){query=e.target.value;renderMenu();}
 if(e.target.id==='admin-search'){adminQuery=e.target.value;renderAdminProducts();}
 if(e.target.id==='stock-search'){stockQuery=e.target.value;renderStock();}
 if(e.target.closest('#product-form')&&e.target.name!=='qty'&&e.target.name!=='unit-mode')updateProductTotal($('#product-form'));
});
document.addEventListener('change',e=>{
 const f=e.target.closest('#checkout-form');
 if(f){const data=new FormData(f),delivery=data.get('delivery')==='delivery',cash=data.get('payment')==='cash';$('#delivery-fields').hidden=!delivery;$('#pickup-fields').hidden=delivery;f.elements.address.required=delivery;f.elements.district.required=delivery;$('#cash-field').hidden=!cash;$('#transfer-field').hidden=cash;}
 const prod=e.target.closest('#product-form');
 if(prod){
  if(e.target.name==='qty'){syncUnits(prod,true);return;}
  if(e.target.name==='unit-mode'){syncUnits(prod);return;}
  const unit=e.target.closest('.unit-editor');
  if(unit&&e.target.checked){
    const name=e.target.name||'';
    if(name.startsWith('all-sauces-'))$$('input[name^="removed-sauce-"]',unit).forEach(s=>s.checked=false);
    if(name.startsWith('removed-sauce-')){const all=$('input[name^="all-sauces-"]',unit);if(all)all.checked=false;}
  }
  updateProductTotal(prod);
 }
});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!f.matches('form'))return;e.preventDefault();const btn=$('button[type=submit]',f);if(btn)btn.disabled=true;
 const d=new FormData(f);const raw=Object.fromEntries(d);
 try{
  if(f.id==='product-form'){const units=getSelections(f);const editId=f.dataset.editId;if(editId){const idx=cart.findIndex(x=>x.lineId===editId);if(idx>=0)cart.splice(idx,1,...units);else cart.push(...units);}else cart.push(...units);saveCart();closeDialog();renderCart();notify(editId?'Pedido actualizado.':'Agregado a tu pedido.');return;}
  if(f.id==='checkout-form'){const o=await api('order',{...raw,items:cart.map(({productId,variantId,qty,expectedUnit,removed,spicy,removedSauces,removeAllSauces,extraIds,note})=>({productId,variantId,qty,expectedUnit,removed,spicy,removedSauces,removeAllSauces,extraIds,note}))});cart=[];saveCart();renderCart();successOrder(o);return;}
  if(f.id==='login-form'||f.id==='recover-form'){await api(f.id==='login-form'?'login':'recover',raw);logged=true;renderAdmin();await loadOrders();return;}
  if(!logged)return;
  if(f.classList.contains('shipping-form')){const shipping=Number(raw.shipping);const o=await api('order-update',{id:f.dataset.id,shipping});orders=orders.map(x=>x.id===o.id?o:x);renderOrders();notify(cashStatus(o.data).kind==='insufficient'?'Costo guardado. El efectivo no alcanza: consultá al cliente.':'Costo guardado. Enviá el total al cliente.');return;}
  if(f.classList.contains('cash-form')){const o=await api('order-update',{id:f.dataset.id,cash:raw.cash});orders=orders.map(x=>x.id===o.id?o:x);renderOrders();notify('Efectivo actualizado.');return;}
  if(f.id==='password-form'){await api('password',raw);f.reset();notify('Contraseña actualizada.');return;}
  const next=copy(catalog);
  if(f.id==='settings-form'){next.settings={...next.settings,address:raw.address,hours:raw.hours};await saveCatalog(next);return;}
  if(f.id==='product-editor'){const product={id:activeEditor.id,name:raw.name,category:raw.category,desc:raw.desc,ingredients:String(raw.ingredients||'').split(',').map(x=>x.trim()).filter(Boolean),variants:$$('.variant-row',f).map(r=>({id:r.dataset.variantId,name:$('[name=variant-name]',r).value,price:Number($('[name=variant-price]',r).value)})),extraIds:d.getAll('extraIds'),spicy:d.has('spicy'),sauceOptions:String(raw.sauceOptions||'').split(',').map(x=>x.trim()).filter(Boolean),aderezos:!!String(raw.sauceOptions||'').trim(),available:d.has('available')};const index=next.products.findIndex(p=>p.id===product.id);if(index>=0)next.products[index]=product;else next.products.push(product);await saveCatalog(next);closeDialog();return;}
  if(f.id==='extra-form'){const extra={id:f.dataset.id,name:raw.name,price:Number(raw.price),available:d.has('available')};const index=next.extras.findIndex(x=>x.id===extra.id);if(index>=0)next.extras[index]=extra;else next.extras.push(extra);await saveCatalog(next);closeDialog();return;}
 }catch(err){errorBox(err);if(err.status===409&&!admin){try{catalog=await api('catalog');renderMenu();}catch{} }}finally{if(btn)btn.disabled=false;}
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;});
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('/sw.js').catch(()=>{});
async function init(){
 loadCart();
 try{catalog=await api('catalog');if(admin){logged=(await api('session')).authenticated;if(logged){renderAdmin();await loadOrders();}else loginPage();}else renderCustomer();}
 catch(e){app.innerHTML='<main class="container"><div class="panel login-box col"><h2>No pudimos cargar el menú</h2><p>'+esc(e.message)+'</p><button onclick="location.reload()">Reintentar</button></div></main>';}
 finally{setTimeout(()=>$('#splash')?.classList.add('hide'),500);}
}
setInterval(async()=>{if(admin&&logged&&tab==='orders'&&!document.hidden&&!modal.open&&!document.activeElement?.matches('input,textarea,select'))await loadOrders();},20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&admin&&logged&&tab==='orders'&&!modal.open&&!document.activeElement?.matches('input,textarea,select'))loadOrders();});
document.addEventListener('visibilitychange',async()=>{if(document.hidden||admin||!catalog)return;try{catalog=await api('catalog');renderMenu();renderCart();}catch{}});
init();
