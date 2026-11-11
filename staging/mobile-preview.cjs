'use strict';
// Temporary protected reverse proxy. Original staging server stays on loopback.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const port=Number(process.env.GIFTDEE_PREVIEW_PORT||14191),targetPort=Number(process.env.GIFTDEE_PREVIEW_TARGET||4190);
// GIFTDEE_PREVIEW_ACCESS lets tests use a throwaway token file instead of the real link's.
const file=process.env.GIFTDEE_PREVIEW_ACCESS||path.resolve(__dirname,'../.staging/mobile-preview-access.json');
const access=JSON.parse(fs.readFileSync(file,'utf8'));
const equal=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
function deny(res,status,message){res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end(message)}
http.createServer((req,res)=>{
 if(Date.now()>=access.expiresAt)return deny(res,410,'Link xem thử đã hết hạn. Liên hệ chủ shop để mở lại.');
 const host=req.headers.host||'',url=new URL(req.url,'http://127.0.0.1');
 if(!/^[a-z0-9-]+\.trycloudflare\.com$/.test(host)&&host!==`127.0.0.1:${port}`)return deny(res,403,'Địa chỉ xem thử không hợp lệ.');
 if(req.method==='GET'&&equal(url.searchParams.get('preview'),access.token)){
  url.searchParams.delete('preview');res.writeHead(303,{'Location':url.pathname+(url.search||''),'Set-Cookie':`giftdee_preview=${access.token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${Math.max(0,Math.floor((access.expiresAt-Date.now())/1000))}`,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});return res.end();
 }
 const cookie=(req.headers.cookie||'').match(/(?:^|; )giftdee_preview=([A-Za-z0-9_-]+)/)?.[1];
 if(!equal(cookie,access.token))return deny(res,403,'Đây là bản xem thử riêng. Vui lòng mở bằng link chủ shop đã gửi.');
 if(url.pathname.startsWith('/api/admin')||(req.method!=='GET'&&req.method!=='HEAD'&&(url.pathname.startsWith('/api/ai/')||url.pathname.startsWith('/api/figurine')||url.pathname==='/api/config')))return deny(res,403,'Chức năng này không mở qua link xem thử mobile.');
 const headers={...req.headers,host:`127.0.0.1:${targetPort}`};
 if(!['GET','HEAD'].includes(req.method)){
  if(req.headers.origin!==`https://${host}`&&!(host===`127.0.0.1:${port}`&&req.headers.origin===`http://${host}`))return deny(res,403,'Nguồn yêu cầu không hợp lệ.');
  headers.origin=`http://127.0.0.1:${targetPort}`;
 }
 delete headers['x-forwarded-host'];delete headers['x-forwarded-for'];
 headers.cookie=(req.headers.cookie||'').split(';').filter(c=>!c.trim().startsWith('giftdee_preview=')).join(';');
 const upstream=http.request({host:'127.0.0.1',port:targetPort,path:url.pathname+url.search,method:req.method,headers},response=>{
  const responseHeaders={...response.headers};if(host.endsWith('.trycloudflare.com')&&responseHeaders['set-cookie'])responseHeaders['set-cookie']=responseHeaders['set-cookie'].map(cookie=>cookie+'; Secure');
  res.writeHead(response.statusCode,{...responseHeaders,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive'});response.pipe(res);
 });
 upstream.on('error',()=>{if(!res.headersSent)deny(res,502,'Máy chủ xem thử đang tạm ngắt. Vui lòng thử lại sau.');else res.end()});req.pipe(upstream);
}).listen(port,'127.0.0.1',()=>console.log('Protected temporary mobile preview proxy ready on loopback.'));
