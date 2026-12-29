import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderMessage} from '../public/order-format.js';
const d={name:'Cliente de prueba',phone:'5493810000000',delivery:'delivery',address:'Calle de prueba 123',district:'Barrio de prueba',reference:'Portón negro',payment:'cash',cash:'30000',subtotal:28000,shipping:null};
const burger={name:'Americana doble',category:'Hamburguesas',variant:'Porción',qty:1,unitPrice:11000,removed:['Huevo','Verduras'],spicy:'con',removedSauces:[],extras:[{name:'Cheddar',price:1000}],note:''};
const triple={name:'Triple jamón y queso',category:'Sanguchitos de miga',variant:'Tostados',qty:1,unitPrice:6000,removed:['Jamón'],spicy:'',removedSauces:[],extras:[],note:''};
const lomo={name:'Lomo común',category:'Sanguches',variant:'Porción',qty:1,unitPrice:11000,removed:[],removedSauces:['Mayonesa'],spicy:'sin',extras:[],note:''};
test('mensaje compacto con tres productos, efectivo y entrega',()=>{
 const text=orderMessage({id:'93BF5155-test',data:{...d,items:[burger,triple,lomo]}});
 assert.match(text,/\*1 x Americana doble\* — \$11.000\nSin huevo, sin verduras · Con ají · Extra: Cheddar \(\+\$1.000\)/);
 assert.match(text,/\*1 x Triple jamón y queso \(Tostados\)\* — \$6.000\nSin jamón/);
 assert.match(text,/\*1 x Lomo común\* — \$11.000\nSin mayonesa · Sin ají/);
 assert.match(text,/Pago: Efectivo · paga con \$30.000/);
 assert.match(text,/Referencia: Portón negro/);
 assert.match(text,/\*SUBTOTAL: \$28.000\*/);
 assert.match(text,/Envío y total final: a confirmar/);
 assert(!text.includes('Preparación —'));assert(!text.includes('Importe:'));
 assert(!text.split('\n').some(x=>/^\s+/.test(x)));
 assert.equal(text.match(/\$11\.000/g).length,2); // one price per item, not four
});
test('media pizza: una unidad y evita notas exactamente repetidas',()=>{
 const pizza={name:'Común',category:'Pizzas',variant:'Media pizza',qty:1,unitPrice:4500,removed:['Orégano'],note:'sin oregano',spicy:'',removedSauces:[],extras:[]};
 const text=orderMessage({id:'9AC5737C-test',data:{...d,payment:'transfer',subtotal:4500,items:[pizza]}});
 assert.match(text,/\n1 unidad\n/);
 assert.match(text,/\*1 x Pizza Común \(Media pizza\)\* — \$4.500\nSin orégano/);
 assert(!text.includes('Nota: sin oregano'));
 assert(text.includes('Transferencia (enviar comprobante al confirmar el total)'));
});
test('no descarta notas distintas y separa unidades de un mismo producto',()=>{
 const text=orderMessage({id:'test-order',data:{...d,delivery:'pickup',subtotal:22000,items:[
  {...burger,removed:[],note:'Sin cortar',removeAllSauces:true},
  {...burger,removed:['Huevo'],note:'Sin huevo y bien caliente',removedSauces:['Mayonesa']}
 ]}});
 assert.match(text,/\*2 x Americana doble\* — \$22.000/);
 assert.match(text,/Unidad 1: Sin aderezos.*Nota: Sin cortar/);
 assert.match(text,/Unidad 2: Sin huevo, sin mayonesa.*Nota: Sin huevo y bien caliente/);
 assert.match(text,/\*TOTAL: \$22.000\*/);
 assert(!text.includes('SUBTOTAL:'));
});
