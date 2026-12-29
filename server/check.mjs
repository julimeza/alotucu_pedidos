import { access } from 'node:fs/promises';
for(const f of ['public/index.html','public/app.js','public/style.css','public/order-format.js','public/assets/fonts/BarlowCondensed_700Bold.ttf','public/assets/fonts/DMSans_400Regular.ttf','public/assets/logo-hd.png','public/manifest.webmanifest','api/pedidos.js','server/catalog.mjs','netlify.toml','netlify/functions/pedidos.mjs']) await access(new URL('../'+f,import.meta.url));
console.log('Archivos listos para publicar.');
