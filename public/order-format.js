// Formato compartido por el carrito, los pedidos del local y WhatsApp.
export const money=n=>'$'+Number(n).toLocaleString('es-AR',{maximumFractionDigits:0});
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
 if(i.removed?.length)lines.push(['Quitar ingredientes',i.removed.join(', ')]);
 if(i.removeAllSauces)lines.push(['Aderezos','Sin aderezos']);
 else if(i.removedSauces?.length)lines.push(['Quitar aderezos',i.removedSauces.join(', ')]);
 // Pedidos de la primera versión se muestran tal cual los recibió el local.
 else if(!('removedSauces' in i)&&i.sauces?.length)lines.push(['Aderezos (selección anterior)',i.sauces.join(', ')]);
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
 const removalText=removed.map((n,index)=>(index===0?'Sin ':'sin ')+plain(n).toLocaleLowerCase('es-AR')).join(', ');
 if(removalText)parts.push(removalText);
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
