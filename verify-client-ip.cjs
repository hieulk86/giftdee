'use strict';
const assert = require('node:assert/strict'),
  clientIp = require('./staging/client-ip.cjs');
const req = (peer, real) => ({ socket: { remoteAddress: peer }, headers: real === undefined ? {} : { 'x-real-ip': real } });
assert.equal(clientIp(req('127.0.0.1', '203.0.113.7')), '203.0.113.7');
assert.equal(clientIp(req('::ffff:127.0.0.1', '2001:db8::1')), '2001:db8::1');
assert.equal(clientIp(req('198.51.100.9', '203.0.113.7')), '198.51.100.9', 'direct clients must not spoof X-Real-IP');
assert.equal(clientIp(req('127.0.0.1', 'not an ip; drop')), '127.0.0.1');
assert.equal(clientIp(req('127.0.0.1')), '127.0.0.1');
assert.equal(clientIp({ headers: {} }), 'local');
console.log('PASS client IP: trusts X-Real-IP only from loopback proxy, rejects spoofed/malformed values.');
