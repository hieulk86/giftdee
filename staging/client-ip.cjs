'use strict';
// Behind nginx every request arrives from loopback, so per-IP limits would lump all visitors together.
// Trust X-Real-IP only from the local proxy; direct clients cannot spoof it.
const loopback=new Set(['127.0.0.1','::1','::ffff:127.0.0.1']);
module.exports=req=>{const peer=req.socket?.remoteAddress||'local',real=String(req.headers['x-real-ip']||'').trim();return loopback.has(peer)&&/^[0-9a-f:.]{2,45}$/i.test(real)?real:peer};
