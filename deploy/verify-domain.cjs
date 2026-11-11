const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const fixture=path.join(__dirname,'../.staging','domain-qa-'+Date.now());
fs.mkdirSync(path.join(fixture,'staging'),{recursive:true});fs.mkdirSync(path.join(fixture,'dist'));
fs.copyFileSync(path.join(__dirname,'server-domain.cjs'),path.join(fixture,'staging/server.cjs'));
fs.copyFileSync(path.join(__dirname,'../staging/catalog.json'),path.join(fixture,'staging/catalog.json'));
fs.writeFileSync(path.join(fixture,'dist/index.html'),'<title>Giftdee domain QA</title>');
const port=14295,child=spawn(process.execPath,[path.join(fixture,'staging/server.cjs')],{env:{...process.env,PORT:String(port),GIFTDEE_PUBLIC_ORIGIN:'https://giftdee.vn',GOIGHEM_TEST_DATA:path.join(fixture,'data')},stdio:['ignore','pipe','pipe']});
function req(host,url='/',method='GET',headers={},data=''){return new Promise((resolve,reject)=>{const q=http.request({host:'127.0.0.1',port,path:url,method,headers:{Host:host,...headers}},r=>{let text='';r.on('data',b=>text+=b);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,text}))});q.on('error',reject);q.end(data)})}
(async()=>{try{
 await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('exit',code=>reject(Error('Server exited '+code)));child.stderr.on('data',b=>{if(String(b).includes('Error:'))reject(Error(String(b)))})});
 assert.equal((await req('giftdee.vn')).status,200);
 assert.equal((await req('evil.example')).status,403);
 assert.equal((await req('www.giftdee.vn')).status,403); // www handled by canonical redirect in nginx.
 const s=await req('giftdee.vn','/api/session');assert.equal(s.status,200);assert.match(s.headers['set-cookie'][0],/; Secure/);
 const csrf=JSON.parse(s.text).csrf,cookie=s.headers['set-cookie'][0].split(';')[0];
 const headers={'Content-Type':'application/json','x-csrf-token':csrf,Cookie:cookie};
 assert.equal((await req('giftdee.vn','/api/config','POST',{...headers,Origin:'https://evil.example'},'{}')).status,403);
 assert.equal((await req('giftdee.vn','/api/config','POST',{...headers,Origin:'http://giftdee.vn'},'{}')).status,403);
 const admin=await req('giftdee.vn','/api/config','POST',{...headers,Origin:'https://giftdee.vn'},'{}');assert.equal(admin.status,403);assert.match(admin.text,/Chỉ chủ shop/);
 assert.equal((await req('giftdee.vn','/api/quote','POST',{...headers,Origin:'https://giftdee.vn','x-csrf-token':'wrong'},'{}')).status,403);
 const local=await req('127.0.0.1:'+port,'/api/session');assert.equal(local.status,200);assert.doesNotMatch(local.headers['set-cookie'][0],/; Secure/);
 assert.equal(JSON.parse((await req('giftdee.vn','/api/config')).text).sample,true);
 console.log('PASS: public host, rejected unknown host, canonical host isolation, Secure cookie, exact HTTPS Origin, CSRF, admin denial, localhost compatibility, sample mode. No requests sent to VPS.');
}finally{child.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
