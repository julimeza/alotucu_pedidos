import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seedCatalog as c} from '../server/catalog.mjs';
import {orderMessage,groupOrder} from '../public/order-format.js';
test('la carta, categorías y precios corresponden a las tres imágenes',()=>{
const expected=[
['Pizzas','Común',[9000,4500]],['Pizzas','Especial',[10000,5000]],['Pizzas','Ternera',[14000,7000]],['Pizzas','Napolitana',[9500,4800]],['Pizzas','Choclo',[11000,5500]],['Pizzas','Roquefort',[11500,5800]],['Pizzas','Alotucu',[14000,7000]],['Pizzas','Pizza papas',[13500,6800]],['Pizzas','Anchoas',[11500,5800]],['Pizzas','Cantimpalo',[12000,6000]],['Pizzas','Bondiola',[13500,7000]],['Pizzas','4 quesos',[12500,6500]],['Pizzas','Pepperoni',[11500,5800]],['Pizzas','Pizza americana',[15000,7500]],
['Sanguches','Carne común',[10000]],['Sanguches','Carne especial',[11000]],['Sanguches','Gigante de nalga',[22000]],['Sanguches','Lomo común',[11000]],['Sanguches','Lomo especial',[12000]],['Sanguches','Lomo gigante',[25000]],['Sanguches','Molida común',[6000]],['Sanguches','Molida especial',[6500]],['Sanguches','Molida gigante',[15000]],['Sanguches','Sanguche de suprema con papas',[6500]],
['Milanesa napo','Milanesa napo',[21000,30000]],['Matambre a la pizza','Matambre a la pizza',[21000,30000]],['Mexicanos','Mexicano',[19000,25000]],['Papas fritas','Papas común',[5000]],['Papas fritas','Papas especial',[6000]],['Papas fritas','Papas gratinadas',[7000]],['Sanguchitos de miga','Triple jamón y queso',[6000,6000]],['Sanguchitos de miga','Triple de ternera y queso',[7500,7500]],['Hamburguesas','Hamburguesa común',[7000]],['Hamburguesas','Hamburguesa especial',[8500]],['Hamburguesas','Americana simple',[9000]],['Hamburguesas','Americana doble',[10000]]
];
assert.deepEqual(c.products.map(p=>[p.category,p.name,p.variants.map(v=>v.price)]),expected);
assert.deepEqual(c.extras.map(e=>[e.name,e.price]),[['Cheddar',1000],['Bacon',1000],['Medallón de carne',2000]]);
assert(c.products.filter(p=>p.category==='Hamburguesas').every(p=>p.extraIds.length===3));
assert(c.products.filter(p=>p.category!=='Hamburguesas').every(p=>p.extraIds.length===0));
assert.deepEqual(c.products.find(p=>p.name==='Carne común').ingredients,['Milanesa de nalga','Verduras']);
assert.deepEqual(c.products.find(p=>p.name==='Carne común').sauceOptions,['Mayonesa','Savora']);
assert.deepEqual(c.products.find(p=>p.name==='Carne especial').sauceOptions,[]);
assert.deepEqual(c.products.find(p=>p.name==='Milanesa napo').ingredients,[]);
assert.deepEqual(c.products.find(p=>p.name==='Matambre a la pizza').ingredients,[]);
assert.deepEqual(c.products.find(p=>p.name==='Americana doble').sauceOptions,['Barbacoa','Mayonesa']);
assert(!c.products.some(p=>p.ingredients.includes('Lechuga')));
});
test('dos milanesas napo: instrucciones distintas, cantidades y total',()=>{
 const base={name:'Milanesa napo',category:'Milanesa napo',variant:'Para 1 persona',qty:1,unitPrice:21000,removed:[],removedSauces:[],removeAllSauces:false,extras:[]};
 const items=[{...base,note:'Bien cocida'},{...base,note:'Sin cortar'}];
 const message=orderMessage({id:'1234567890',data:{items,name:'Persona',phone:'5493811234567',delivery:'delivery',payment:'transfer',address:'Calle 123',district:'Centro',subtotal:42000}});
 assert.equal(groupOrder(items)[0].qty,2);
 assert.match(message,/2 x Milanesa napo/);
 assert.match(message,/Unidad 1: Nota: Bien cocida[\s\S]*Unidad 2: Nota: Sin cortar/);
 assert.match(message,/SUBTOTAL: \$42.000/);
 assert.match(message,/Envío y total final: a confirmar/);
});
