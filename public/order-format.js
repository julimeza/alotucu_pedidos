// Formato compartido por el carrito, los pedidos del local y WhatsApp.
export const money=n=>'$'+Number(n).toLocaleString('es-AR',{maximumFractionDigits:0});
// Disponibilidad compartida entre el navegador y el servidor. Los catálogos
// existentes conservan precios y productos; solo se infieren los indispensables.
const stockNorm=v=>String(v??'').trim().replace(/\s+/g,' ').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
// Variantes inequívocas del mismo insumo. No agrupar quesos ni carnes diferentes.
const stockAliases=new Map(Object.entries({
 'tomate':'Tomate','tomates':'Tomate',
 'huevo':'Huevo','huevos':'Huevo','huevo frito':'Huevo','huevos fritos':'Huevo',
 'papa':'Papas','papas':'Papas','papa frita':'Papas','papas fritas':'Papas',
 'aderezo':'Aderezos','aderezos':'Aderezos'
}));
export const stockName=v=>stockAliases.get(stockNorm(v))||String(v??'').trim().replace(/\s+/g,' ');
export const stockKey=v=>stockNorm(stockName(v));
export function uniqueStockNames(names){
 const unique=new Map();
 for(const n of names||[]){const name=stockName(n);if(name&&!unique.has(stockKey(name)))unique.set(stockKey(name),name);}
 return [...unique.values()];
}
export function catalogStockNames(c){
 return uniqueStockNames([...(c.stockIngredients||[]),...c.products.flatMap(p=>[...p.ingredients,...stockSauces(p)]),...c.extras.map(e=>e.name),...c.blockedIngredients]);
}
export const ingredientBlocked=(c,name)=>(c.blockedIngredients||[]).some(b=>stockKey(b)===stockKey(name));
export function toggleStockIngredient(c,name){
 const key=stockKey(name);
 if(!key||!catalogStockNames(c).some(n=>stockKey(n)===key))throw Error('El ingrediente no existe.');
 const blocked=ingredientBlocked(c,name);
 return {...c,blockedIngredients:uniqueStockNames(blocked?c.blockedIngredients.filter(b=>stockKey(b)!==key):[...c.blockedIngredients,stockName(name)])};
}
export function addStockIngredient(c,{name,productIds=[],unavailable=false}){
 name=stockName(name);
 if(!name||name.length>80||!/[\p{L}\p{N}]/u.test(name)||/[,;\r\n]/.test(name))throw Error('Ingresá un nombre de ingrediente válido (uno por vez).');
 if(catalogStockNames(c).some(n=>stockKey(n)===stockKey(name)))throw Error('Ese ingrediente ya existe en Disponibilidad.');
 if((c.stockIngredients||[]).length>=1000)throw Error('Alcanzaste el límite de ingredientes.');
 if(c.products.some(p=>productIds.includes(p.id)&&p.ingredients.length>=50))throw Error('Una de las comidas seleccionadas ya tiene 50 ingredientes.');
 const products=c.products.map(p=>productIds.includes(p.id)?{...p,ingredients:[...p.ingredients,name]}:p);
 return {...c,products,stockIngredients:uniqueStockNames([...(c.stockIngredients||[]),name]),blockedIngredients:uniqueStockNames([...c.blockedIngredients,...(unavailable?[name]:[])])};
}
export function stockSauces(p){
 if(Array.isArray(p.sauceOptions))return p.sauceOptions;
 return [...new Set([...(p.aderezos&&p.ingredients.some(x=>stockNorm(x)==='aderezo')?['Mayonesa','Savora']:[]),...p.ingredients.filter(x=>['mayonesa','barbacoa'].includes(stockNorm(x)))])];
}
export function indispensableIngredients(p){
 const ingredients=p.ingredients||[];
 if(Array.isArray(p.essentialIngredients))return ingredients.filter(i=>p.essentialIngredients.some(x=>stockKey(x)===stockKey(i)));
 const category=stockNorm(p.category);
 let defaults=[];
 if(['sanguches','hamburguesas','mexicanos'].includes(category))defaults=['milanesa de nalga','molida','lomo','suprema','medallon de carne'];
 else if(category==='papas fritas')defaults=['papas'];
 else if(category==='sanguchitos de miga')defaults=['jamon','ternera'];
 return ingredients.filter(i=>defaults.includes(stockKey(i)));
}
export function productStock(p,c){
 const essentials=indispensableIngredients(p),sauces=stockSauces(p);
 const missingEssential=essentials.filter(x=>ingredientBlocked(c,x));
 const missingIngredients=(p.ingredients||[]).filter(x=>!essentials.includes(x)&&!sauces.some(y=>stockNorm(y)===stockNorm(x))&&stockNorm(x)!=='aderezo'&&ingredientBlocked(c,x));
 const missingSauces=sauces.filter(x=>ingredientBlocked(c,x)||ingredientBlocked(c,'Aderezo')||ingredientBlocked(c,'Aderezos'));
 return {available:p.available!==false&&!missingEssential.length,missingEssential,missingIngredients,missingSauces,omissions:[...new Set([...missingIngredients,...missingSauces])]};
}
// Escapes Unicode completos, incluidos los caracteres fuera del plano básico.
const emoji={
 food:'\u{1F354}', receipt:'\u{1F9FE}', scooter:'\u{1F6F5}', pin:'\u{1F4CD}',
 cash:'\u{1F4B5}', card:'\u{1F4B3}', total:'\u{1F4B0}', hello:'\u{1F44B}',
 check:'\u2705', clip:'\u{1F4CE}', bag:'\u{1F6CD}\uFE0F', smile:'\u{1F60A}',
 link:'\u{1F517}', person:'\u{1F464}', warning:'\u26A0\uFE0F', point:'\u{1F449}'
};
// En escritorio evitar la redirección wa.me -> app nativa que puede estropear emojis.
export function whatsappUrl(phone,message,desktop=false){
 const text=encodeURIComponent(message);
 return desktop&&phone?'https://web.whatsapp.com/send?phone='+encodeURIComponent(phone)+'&text='+text:
  'https://wa.me/'+encodeURIComponent(phone||'')+'?text='+text;
}
const plain=v=>String(v??'').replace(/[\r\n\t]+/g,' ').replace(/[*_~`]/g,'').trim();
export function productLabel(i){return i.category==='Pizzas'&&!/^pizza\s/i.test(i.name)?'Pizza '+i.name:i.name;}
export function customization(i,{includeDefault=false}={}){
 const lines=[];
 const mark=name=>name+((i.stockOmissions||[]).includes(name)?' (agotado)':'');
 if(i.removed?.length)lines.push(['Ingredientes',i.removed.map(n=>'Sin '+mark(n).toLocaleLowerCase('es-AR')).join(', ')]);
 if(i.removeAllSauces)lines.push(['Aderezos','Sin aderezos']);
 else if(i.removedSauces?.length)lines.push(['Aderezos',i.removedSauces.map(n=>'Sin '+mark(n).toLocaleLowerCase('es-AR')).join(', ')]);
 // Pedidos de la primera versión se muestran tal cual los recibió el local.
 else if(!('removedSauces' in i)&&i.sauces?.length)lines.push(['Aderezos (selección anterior)',i.sauces.join(', ')]);
 if(i.removeAllSauces&&i.stockOmissions?.length)lines.push(['Sin stock',i.stockOmissions.join(', ')]);
 if(i.spicy)lines.push(['Ají',i.spicy==='con'?'Con ají':'Sin ají']);
 if(i.extras?.length)lines.push(['Agregados',i.extras.map(e=>e.name+' (+'+money(e.price)+')').join(', ')]);
 if(i.note)lines.push(['Cómo prepararlo',i.note]);
 if(!lines.length&&includeDefault)lines.push(['Preparación','Como viene en la carta']);
 return lines;
}
// Mantiene distintas preparaciones separadas y agrupa por producto/presentación.
export function groupOrder(items){
 const groups=new Map();
 for(const item of items){
  const key=JSON.stringify([item.category,item.name,item.variant]);
  if(!groups.has(key))groups.set(key,{name:productLabel(item),category:item.category,variant:item.variant,qty:0,total:0,lines:[]});
  const g=groups.get(key);g.qty+=item.qty;g.total+=item.qty*item.unitPrice;g.lines.push(item);
 }
 return [...groups.values()];
}
// WhatsApp: una línea de precio por producto, sin sangrías ni importes repetidos.
const normal=v=>plain(v).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[,:;.!?]+/g,' ').replace(/\s+/g,' ').trim();
function compactPreparation(i){
 const removed=[...new Set([...(i.removed||[]),...(i.removeAllSauces?['Aderezos']:(i.removedSauces||[]))])];
 const parts=[];
 const removalText=removed.map((n,index)=>(index===0?'Sin ':'sin ')+plain(n).toLocaleLowerCase('es-AR')+((i.stockOmissions||[]).includes(n)?' (agotado)':'')).join(', ');
 if(removalText)parts.push(removalText);
 if(i.removeAllSauces){const omitted=(i.stockOmissions||[]).filter(n=>!removed.includes(n));if(omitted.length)parts.push('Sin stock: '+omitted.map(plain).join(', '));}
 if(!('removedSauces' in i)&&i.sauces?.length&&!i.removeAllSauces)parts.push('Aderezos: '+i.sauces.map(plain).join(', '));
 const aji=i.spicy?(i.spicy==='con'?'Con ají':'Sin ají'):'';
 if(aji)parts.push(aji);
 if(i.extras?.length)parts.push('Extra: '+i.extras.map(e=>plain(e.name)+' (+'+money(e.price)+')').join(', '));
 const note=plain(i.note);
 // Omitir solo notas que repiten exactamente una opción ya seleccionada.
 const repeats=new Set([...removed.map(n=>normal('Sin '+n)),normal('Sin '+removed.join(', ')),normal(removalText),normal(aji),...(i.removeAllSauces?[normal('sin todos los aderezos'),normal('sin aderezo')]:[])]);
 if(note&&!repeats.has(normal(note)))parts.push('Nota: '+note);
 return parts.join(' · ');
}
// Pesos enteros: acepta 10000, 10.000 y $10.000.
export function parseCash(v){
 if(typeof v!=='string'&&typeof v!=='number')return null;
 const raw=String(v).trim().replace(/^\$\s*/,'');
 if(!/^\d+$/.test(raw)&&!/^\d{1,3}(?:[. ]\d{3})+$/.test(raw))return null;
 const n=Number(raw.replace(/[. ]/g,''));
 return Number.isSafeInteger(n)&&n>=0?n:null;
}
function cashLabel(v){const n=parseCash(v);return n===null?plain(v):money(n);}
export const totalFor=d=>d.delivery==='pickup'?Number(d.subtotal):
 d.shipping==null?null:Number(d.subtotal)+Number(d.shipping);
export function cashStatus(d){
 const amount=parseCash(d.cash),total=totalFor(d);
 if(d.payment!=='cash')return {kind:'transfer',amount:null,total};
 if(total===null)return {kind:'pending',amount,total};
 if(amount===null)return {kind:'unknown',amount,total};
 if(amount<total)return {kind:'insufficient',amount,total,missing:total-amount};
 if(amount===total)return {kind:'exact',amount,total,change:0};
 return {kind:'change',amount,total,change:amount-total};
}
function cashFollowUp(d){
 const status=cashStatus(d);
 if(status.kind==='insufficient')return [
  emoji.warning+' Faltan '+money(status.missing)+'.'
 ];
 if(status.kind==='unknown')return [];
 if(status.kind==='exact')return [emoji.check+' Pagás justo, sin vuelto.'];
 if(status.kind==='change')return ['Vuelto: '+money(status.change)];
 if(status.kind==='pending')return ['El monto en efectivo se confirma cuando sepamos el costo del envío.'];
 return [];
}
function customerCashFollowUp(d){
 const status=cashStatus(d);
 if(status.kind==='insufficient')return ['Monto en efectivo a confirmar con el local.'];
 if(status.kind==='unknown')return [];
 return cashFollowUp(d).map(line=>line.replace('Pagás justo','Pago justo'));
}
export const orderLabel=o=>Number.isSafeInteger(Number(o.order_number))&&Number(o.order_number)>0?'Pedido '+o.order_number:'Pedido sin número';
export function orderMessage(o){
 const d=o.data,groups=groupOrder(d.items),qty=d.items.reduce((n,i)=>n+i.qty,0);
 const rows=groups.map(g=>{
  const presentation=g.variant&&g.variant!=='Porción'?' ('+plain(g.variant)+')':'';
  const title='*'+g.qty+' x '+plain(g.name)+presentation+'* — '+money(g.total);
  if(g.lines.length===1){
   const detail=compactPreparation(g.lines[0]);
   return title+(detail?'\n'+detail:'');
  }
  let unit=0;
  const details=g.lines.map(i=>{
   const start=unit+1;unit+=i.qty;
   const label=i.qty===1?'Unidad '+start:'Unidades '+start+' a '+unit;
   return label+': '+(compactPreparation(i)||'Como viene en la carta');
  });
  return title+'\n'+details.join('\n');
 });
 const payment=d.payment==='cash'?'Efectivo'+(parseCash(d.cash)!==null?' · paga con '+cashLabel(d.cash):' · monto a confirmar'):'Transferencia (enviar comprobante al confirmar el total)';
 const totals=d.delivery==='pickup'?['*TOTAL: '+money(d.subtotal)+'*']:
   d.shipping!=null?['Subtotal: '+money(d.subtotal),'Envío: '+money(d.shipping),'*TOTAL: '+money(d.subtotal+d.shipping)+'*']:
   ['*SUBTOTAL: '+money(d.subtotal)+'*','Envío y total final: a confirmar.'];
 return [
  emoji.food+' *A LO TUCU | '+orderLabel(o)+'*',
  '',
  emoji.person+' *Datos del cliente*',
  'Nombre: '+plain(d.name),
  'WhatsApp: +'+plain(d.phone),
  '',
  emoji.receipt+' *Detalle del pedido*',
  qty+' '+(qty===1?'unidad':'unidades'),
  '',
  rows.join('\n\n'),
  '',
  emoji.pin+' *Entrega y pago*',
  (d.delivery==='pickup'?emoji.bag:emoji.scooter)+' Entrega: '+(d.delivery==='pickup'?'Retiro en el local':'Cadete a domicilio'),
  ...(d.delivery==='delivery'?['Dirección: '+plain(d.address),'Barrio: '+plain(d.district),...(d.reference?['Referencia: '+plain(d.reference)]:[])]:[]),
  (d.payment==='cash'?emoji.cash:emoji.card)+' Pago: '+payment,
  ...(d.notes?['Observación general: '+plain(d.notes)]:[]),
  '',
  ...totals.map((line,i)=>i===totals.length-1&&d.delivery==='delivery'&&d.shipping==null?emoji.scooter+' '+line:line.startsWith('*')?emoji.total+' '+line:line.startsWith('Envío:')?emoji.scooter+' '+line:line),
  ...(d.payment==='cash'?customerCashFollowUp(d):[])
 ].join('\n');
}

// Mensajes del local: resumen breve, importes claros y avisos por WhatsApp común.
const greeting=d=>'¡Hola, '+plain(d.name)+'! '+emoji.hello;
const heading=o=>emoji.food+' *A LO TUCU | '+orderLabel(o)+'*';
const summaryLine=g=>'• '+g.qty+' x '+plain(g.name)+(g.variant&&g.variant!=='Porción'?' ('+plain(g.variant)+')':'')+' — '+money(g.total);
export function ownerTotalMessage(o){
 const d=o.data,total=totalFor(d),cash=d.payment==='cash';
 const needsCashAnswer=['insufficient','unknown'].includes(cashStatus(d).kind);
 const rows=groupOrder(d.items).map(summaryLine);
 return [
  heading(o),greeting(d),'',
  emoji.receipt+' *Resumen de tu pedido*',...rows,'',
  'Subtotal: '+money(d.subtotal),
  d.delivery==='pickup'?emoji.bag+' Retiro en el local: $0':
   emoji.scooter+' Envío: '+(d.shipping==null?'a confirmar':money(d.shipping)),
  emoji.total+' *TOTAL A PAGAR: '+(total==null?'a confirmar':money(total))+'*','',
  (cash?emoji.cash+' Pago: Efectivo'+(parseCash(d.cash)!==null?' · paga con '+cashLabel(d.cash):' · monto a confirmar'):emoji.card+' Pago: Transferencia'),
  ...(cash?cashFollowUp(d):[]),
  ...(!cash?[d.paid?emoji.check+' Pago recibido.':total==null?'Te confirmaremos el total antes de que hagas la transferencia.':emoji.clip+' Cuando hagas la transferencia, por favor envianos el comprobante.']:[]),
  '', ...(needsCashAnswer?[emoji.point+' *¿CON CUÁNTO VAS A PAGAR EN EFECTIVO?*']:['¡Muchas gracias por elegirnos! '+emoji.smile])
 ].join('\n');
}
export function ownerPaidMessage(o){
 const d=o.data,total=totalFor(d);
 return [
  emoji.check+' *¡Pago recibido!*',greeting(d),'',
  orderLabel(o),
  ...(total==null?[]:[emoji.total+' Total abonado: '+money(total)]),'',
  '¡Gracias por tu pedido! '+emoji.smile
 ].join('\n');
}
export function ownerReadyMessage(o,address){
 const d=o.data,pickup=d.delivery==='pickup';
 return [
  pickup?emoji.bag+' *¡Tu pedido está listo para retirar!*':emoji.scooter+' *¡Ahí va el cadete!*',
  greeting(d),'',orderLabel(o),
  ...(pickup?[emoji.pin+' Retiro en: '+plain(address)]:[emoji.pin+' Dirección: '+[d.address,d.district].map(plain).filter(Boolean).join(' · '),'Por favor, esperalo afuera.']),
  '', '¡Muchas gracias por elegir A Lo Tucu! '+emoji.smile
 ].join('\n');
}
export function ownerConversationMessage(o){
 return [heading(o),greeting(o.data),'','Te escribimos desde A Lo Tucu por tu pedido.'].join('\n');
}
export function shareMenuMessage(link){
 return [emoji.food+' *A LO TUCU DELIVERY*','¡Hola! '+emoji.hello,'','Mirá nuestra carta y armá tu pedido desde este enlace:',emoji.link+' '+link,'','Elegí lo que quieras y envianos tu pedido por WhatsApp.'].join('\n');
}
