'use strict';
// Several admin scripts each GET /api/session while the page loads. On a first visit (no cookie yet)
// every one of those requests used to create its own session, so the cookie the browser kept could
// belong to a different session than the CSRF token a script stored, and that script's next POST got 403.
// Load this before the other scripts: concurrent GET /api/session calls share one request.
(()=>{const fetch0=window.fetch.bind(window);let pending=null;
 window.fetch=(input,init)=>{
  const raw=typeof input==='string'||input instanceof URL?String(input):input?.url,method=String(init?.method||input?.method||'GET').toUpperCase();
  const url=raw&&new URL(raw,location.href);
  if(method!=='GET'||!url||url.origin!==location.origin||url.pathname!=='/api/session')return fetch0(input,init);
  if(!pending){pending=fetch0(input,init);pending.then(()=>{},()=>{}).finally(()=>setTimeout(()=>{pending=null}))}
  return pending.then(r=>r.clone());
 };
})();
