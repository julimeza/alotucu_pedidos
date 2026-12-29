// Adaptador de Netlify Functions: reutiliza la API del proyecto sin duplicar la lógica.
import handler from '../../api/pedidos.js';

export const config={path:'/api/pedidos'};

const MAX_BODY=1_000_000;
const tooLarge=()=>new Response(JSON.stringify({error:'Solicitud demasiado grande.'}),{
 status:413,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
});

export default async function pedidos(request,context){
 const parsed=new URL(request.url);
 const headers=Object.fromEntries(request.headers);
 // El origen se compara con la URL real del sitio. No confiar en IP enviada por el cliente.
 headers.host=parsed.host;
 headers['x-real-ip']=context?.ip||'unknown';
 delete headers['x-forwarded-for'];
 let raw='';
 if(request.body){
  const length=Number(request.headers.get('content-length'));
  if(length>MAX_BODY)return tooLarge();
  const reader=request.body.getReader(),decoder=new TextDecoder();
  let bytes=0;
  try{
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>MAX_BODY){await reader.cancel();return tooLarge();}
    raw+=decoder.decode(value,{stream:true});
   }
   raw+=decoder.decode();
  }finally{reader.releaseLock();}
 }
 const req={method:request.method,url:parsed.pathname+parsed.search,headers,body:raw};
 const responseHeaders=new Headers();
 let responseBody='';
 const res={
  statusCode:200,
  setHeader(name,value){responseHeaders.set(name,String(value));},
  end(value){responseBody=value??'';}
 };
 await handler(req,res);
 return new Response(responseBody,{status:res.statusCode,headers:responseHeaders});
}
