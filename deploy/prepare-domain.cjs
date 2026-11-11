const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../staging/server.cjs'),'utf8');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
let updated=source;
function replace(a,b){if(updated.split(a).length!==2)throw Error('Baseline mismatch: '+a);updated=updated.replace(a,b)}
replace("fs.mkdirSync(folder,{recursive:true});",`const publicOrigin=process.env.GIFTDEE_PUBLIC_ORIGIN||'';
if(publicOrigin&&publicOrigin!=='https://giftdee.vn')throw Error('Unexpected public origin');
const localHosts=['127.0.0.1:'+port,'localhost:'+port];
const expectedOrigin=host=>publicOrigin&&host==='giftdee.vn'?publicOrigin:'http://'+host;
fs.mkdirSync(folder,{recursive:true});`);
replace("if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))", "if(!localHosts.includes(req.headers.host)&&!(publicOrigin&&req.headers.host==='giftdee.vn'))");
replace("req.headers.origin!=='http://'+req.headers.host", "req.headers.origin!==expectedOrigin(req.headers.host)");
replace('Max-Age=2592000`','Max-Age=2592000${publicOrigin&&req.headers.host===\'giftdee.vn\'?\'; Secure\':\'\'}`');
fs.writeFileSync(path.join(__dirname,'server-domain.cjs'),updated);
fs.writeFileSync(path.join(__dirname,'domain-source-hashes.json'),JSON.stringify({before:hash(source),after:hash(updated)},null,2));
console.log('Prepared exact-origin validation and Secure public cookies; localhost retained.');
