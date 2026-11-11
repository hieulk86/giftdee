'use strict';
const fs=require('node:fs'),http=require('node:http'),crypto=require('node:crypto'),path=require('node:path');
const root=__dirname,token=crypto.randomBytes(32).toString('hex'),expires=Date.now()+30*60*1000;
const files={'release.zip':'giftdee-release-20261016.zip','deploy.py':'release-vps-20261016.py'};
const state={port:14990,token,expires};fs.writeFileSync('D:/Giftdee/deploy-transfer-20261016.json',JSON.stringify(state),{mode:0o600});
http.createServer((req,res)=>{const name=req.url?.split('/').pop();if(Date.now()>expires||req.method!=='GET'||req.url!=='/'+token+'/'+name||!files[name]){res.writeHead(404).end();return}const target=path.join(root,files[name]);res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':fs.statSync(target).size,'Cache-Control':'no-store','X-Robots-Tag':'noindex,nofollow','X-Content-Type-Options':'nosniff'});fs.createReadStream(target).pipe(res)}).listen(14990,'127.0.0.1',()=>console.log('Deployment transfer ready, expires in 30 minutes; only two immutable artifacts allowed.'));
