'use strict';
const fs=require('node:fs'),https=require('node:https'),assert=require('node:assert/strict');
const host=fs.readFileSync('.staging/mobile-tunnel.err.log','utf8').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];if(!host)throw Error('Tunnel has no confirmed URL.');
const access=JSON.parse(fs.readFileSync('.staging/mobile-preview-access.json','utf8'));
const route=['/','/member.html','/login.html','/register.html'].includes(process.argv[2])?process.argv[2]:'/goblin.html';
const request=(route,cookie='')=>new Promise((resolve,reject)=>{const req=https.get(host+route,{headers:cookie?{Cookie:cookie}:{}},res=>{const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text:Buffer.concat(chunks).toString()}))});req.setTimeout(20000,()=>req.destroy(Error('Public preview check timed out.')));req.on('error',reject)});
(async()=>{
 const locked=await request(route);assert.equal(locked.status,403);
 const boot=await request(route+'?preview='+access.token);assert.equal(boot.status,303);const cookie=boot.headers['set-cookie']?.[0]?.split(';')[0];assert(cookie);
 const auth=route==='/login.html'||route==='/register.html';
 const page=await request(route,cookie);assert.equal(page.status,200);assert(page.text.includes(auth?'auth.js':route==='/'?'Giftdee':route==='/member.html'?'member.js':'0935237932'));
 const script=await request(auth?'/auth.js':route==='/'?'/app.js':route==='/member.html'?'/member.js':'/ai.js',cookie);assert.equal(script.status,200);
 const link={url:host+route+'?preview='+access.token,expiresAt:access.expiresAt};fs.writeFileSync('.staging/mobile-preview-link.json',JSON.stringify(link));
 console.log(JSON.stringify({url:link.url,expiresAt:new Date(link.expiresAt).toISOString(),publicCheck:'PASS: locked without link; authorized page and JS available'}));
})().catch(e=>{console.error(e.message);process.exitCode=1});
