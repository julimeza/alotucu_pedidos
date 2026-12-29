import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
process.env.ALOTUCU_LOCAL='1';
const {default:handler}=await import('../api/pedidos.js');
const root=resolve(fileURLToPath(new URL('../public/',import.meta.url)));
const type={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/api/pedidos'||url.pathname==='/api')return handler(req,res);
 try{let f=resolve(root,'.'+decodeURIComponent(url.pathname));if(f!==root&&!f.startsWith(root+sep))throw Error();if((await stat(f)).isDirectory())f=resolve(f,'index.html');const b=await readFile(f);res.setHeader('Content-Type',type[extname(f)]||'application/octet-stream');res.end(b);}catch{res.statusCode=404;res.end('No encontrado');}
});
server.listen(Number(process.env.PORT||5173),'127.0.0.1',()=>console.log('A Lo Tucu — prueba local: http://localhost:'+server.address().port));
