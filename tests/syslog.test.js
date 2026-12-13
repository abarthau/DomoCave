/* Test du journal syslog : un vrai récepteur UDP local reçoit un message RFC 5424 bien formé. */
const test = require('node:test'), assert = require('node:assert/strict'), dgram = require('node:dgram');
const { startServer } = require('./helpers');

test('envoi syslog UDP au format RFC 5424 puis 3164', async () => {
  const S = await startServer(), rx = dgram.createSocket('udp4'), got = [];
  rx.on('message', m => got.push(String(m))); await new Promise(r => rx.bind(0, '127.0.0.1', r));
  try {
    const port = rx.address().port;
    const t1 = await S.call('POST', '/api/syslog/test', { host: '127.0.0.1', port, proto: 'udp', fmt: '5424', facility: 16 });
    assert.equal(t1.json.ok, true);
    const t2 = await S.call('POST', '/api/syslog/test', { host: '127.0.0.1', port, proto: 'udp', fmt: '3164', facility: 1 });
    assert.equal(t2.json.ok, true);
    await new Promise(r => setTimeout(r, 300));
    assert.match(got[0], /^<134>1 \d{4}-\d\d-\d\dT[\d:.]+Z \S+ domocave \d+ - - Test syslog/);
    assert.match(got[1], /^<14>[A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d \S+ domocave\[\d+\]: Test syslog/);
    assert.equal((await S.call('POST', '/api/syslog', { on: true, host: 'bad host!' })).status, 400);
  } finally { rx.close(); S.stop(); }
});
