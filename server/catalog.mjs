// Transcripción de las tres cartas de A Lo Tucu. No se agregan alimentos inferidos.
const products=[];
const generalSauces=['Mayonesa','Savora']; // indicados por Juli para los productos que dicen aderezo
const extrasBurger=['cheddar','bacon','medallon'];
const add=(category,name,desc,ingredients,prices,opts={})=>products.push({
 id:'p'+(products.length+1), category,name,desc,
 ingredients:ingredients.split('|').filter(Boolean),
 variants:typeof prices==='number'?[{id:'normal',name:'Porción',price:prices}]:prices.map(([name,price],i)=>({id:'v'+i,name,price})),
 extraIds:opts.extras||[],available:true,spicy:opts.spicy??false,
 sauceOptions:opts.sauces||[],aderezos:!!opts.sauces?.length
});
const pizza=(n,d,i,p,m,sauces=[])=>add('Pizzas',n,d,i,[['Entera',p],['Media pizza',m]],{sauces});
pizza('Común','Salsa, queso, aceitunas y orégano.','Salsa|Queso|Aceitunas|Orégano',9000,4500);
pizza('Especial','Salsa, jamón, queso, morrones y aceitunas.','Salsa|Jamón|Queso|Morrones|Aceitunas',10000,5000);
pizza('Ternera','Salsa, queso, ternera, morrones, aceitunas y orégano.','Salsa|Queso|Ternera|Morrones|Aceitunas|Orégano',14000,7000);
pizza('Napolitana','Salsa, queso, tomates y orégano.','Salsa|Queso|Tomates|Orégano',9500,4800);
pizza('Choclo','Salsa, queso, choclo en granos y orégano.','Salsa|Queso|Choclo en granos|Orégano',11000,5500);
pizza('Roquefort','Salsa y queso roquefort.','Salsa|Queso roquefort',11500,5800);
pizza('Alotucu','Salsa, queso, papas fritas, 4 huevos fritos y orégano.','Salsa|Queso|Papas fritas|Huevos fritos|Orégano',14000,7000);
pizza('Pizza papas','Salsa, queso, papas fritas y cheddar.','Salsa|Queso|Papas fritas|Cheddar',13500,6800);
pizza('Anchoas','Salsa, queso, anchoas y orégano.','Salsa|Queso|Anchoas|Orégano',11500,5800);
pizza('Cantimpalo','Salsa, queso cantimpalo, morrones y orégano.','Salsa|Queso|Cantimpalo|Morrones|Orégano',12000,6000);
pizza('Bondiola','Salsa, queso, bondiola, morrones, aceitunas y orégano.','Salsa|Queso|Bondiola|Morrones|Aceitunas|Orégano',13500,7000);
pizza('4 quesos','Salsa, muzza, cremoso, tybo y roquefort.','Salsa|Muzza|Queso cremoso|Queso tybo|Queso roquefort',12500,6500);
pizza('Pepperoni','Salsa, queso y pepperoni.','Salsa|Queso|Pepperoni',11500,5800);
pizza('Pizza americana','Salsa, queso, cheddar, bacon y barbacoa.','Salsa|Queso|Cheddar|Bacon',15000,7500,['Barbacoa']);
// "Verduras" se conserva como figura en la carta, sin inventar lechuga/tomate.
const s=(n,d,i,p,sauces=[])=>add('Sanguches',n,d,i,p,{spicy:true,sauces});
s('Carne común','Milanesa de nalga, verduras y aderezo.','Milanesa de nalga|Verduras',10000,generalSauces);
s('Carne especial','Milanesa de nalga, jamón, queso, huevo y papas.','Milanesa de nalga|Jamón|Queso|Huevo|Papas',11000);
s('Gigante de nalga','Pan de 42 cm, mila de nalga, jamón, queso, huevo y 1 porción de papas.','Milanesa de nalga|Jamón|Queso|Huevo|Papas',22000);
s('Lomo común','Bife de lomo, verduras, aderezo y papas.','Lomo|Verduras|Papas',11000,generalSauces);
s('Lomo especial','Bife de lomo, jamón, queso, huevo y papas.','Lomo|Jamón|Queso|Huevo|Papas',12000);
s('Lomo gigante','Pan de 42 cm, bifes de lomo, jamón, queso, huevo y 1 porción de papas.','Lomo|Jamón|Queso|Huevo|Papas',25000);
s('Molida común','Mila de molida, verduras y aderezo.','Molida|Verduras',6000,generalSauces);
s('Molida especial','Mila de molida, huevo, verduras, aderezo y papas.','Molida|Huevo|Verduras|Papas',6500,generalSauces);
s('Molida gigante','Mila de molida, jamón, queso, huevo y papas.','Molida|Jamón|Queso|Huevo|Papas',15000);
s('Sanguche de suprema con papas','Sanguche de suprema con papas.','Suprema|Papas',6500);
const b=(n,d,i,p,sauces=[])=>add('Hamburguesas',n,d,i,p,{spicy:true,sauces,extras:extrasBurger});
b('Hamburguesa común','Medallón 150 g, verduras, aderezos y papas.','Medallón de carne|Verduras|Papas',7000,generalSauces);
b('Hamburguesa especial','Medallón 150 g, jamón, queso, huevo y papas.','Medallón de carne|Jamón|Queso|Huevo|Papas',8500);
b('Americana simple','Medallón 150 g, huevo, cheddar, barbacoa, bacon, verduras y mayonesa.','Medallón de carne|Huevo|Cheddar|Bacon|Verduras',9000,['Barbacoa','Mayonesa']);
// La carta pone “12 medallones” de modo ambiguo. No se inventa la cantidad.
b('Americana doble','Medallones 150 g, huevo, cheddar, bacon, barbacoa, verduras, mayonesa y papas.','Medallón de carne|Huevo|Cheddar|Bacon|Verduras|Papas',10000,['Barbacoa','Mayonesa']);
// Estos platos no tienen un listado de ingredientes en la carta, solo rendimientos.
// La sección de personalización deja un campo de observaciones para ellos.
add('Milanesa napo','Milanesa napo','Para 1 persona: comen 2 personas. Para 2 personas: comen 4 o 5 personas.','',[['Para 1 persona',21000],['Para 2 personas',30000]]);
add('Matambre a la pizza','Matambre a la pizza','Para 1 persona: comen 2 personas. Para 2 personas: comen 4 o 5 personas.','',[['Para 1 persona',21000],['Para 2 personas',30000]]);
add('Mexicanos','Mexicano','Pan de miga triple, bife de lomo, jamón, queso, tomate, salsita, huevo, aceitunas y orégano.','Lomo|Jamón|Queso|Tomate|Salsita|Huevo|Aceitunas|Orégano',[['Para 1 persona',19000],['Para 2 personas',25000]],{spicy:true});
add('Papas fritas','Papas común','','Papas',5000);
add('Papas fritas','Papas especial','Papas, cheddar y bacon.','Papas|Cheddar|Bacon',6000);
add('Papas fritas','Papas gratinadas','Papas y queso cremoso.','Papas|Queso cremoso',7000);
add('Sanguchitos de miga','Triple jamón y queso','4 triangulitos fríos o tostados.','Jamón|Queso',[['Fríos',6000],['Tostados',6000]]);
add('Sanguchitos de miga','Triple de ternera y queso','4 triangulitos fríos o tostados.','Ternera|Queso',[['Fríos',7500],['Tostados',7500]]);
const order=['Pizzas','Sanguches','Milanesa napo','Matambre a la pizza','Mexicanos','Papas fritas','Sanguchitos de miga','Hamburguesas'];
products.sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category));
export const seedCatalog={revision:2,products,extras:[{id:'cheddar',name:'Cheddar',price:1000,available:true},{id:'bacon',name:'Bacon',price:1000,available:true},{id:'medallon',name:'Medallón de carne',price:2000,available:true}],blockedIngredients:[],settings:{name:'A Lo Tucu',phone:'5493815308444',address:'Diagonal Luis Agote 495',hours:'21:00 a 00:30',accepting:true}};
