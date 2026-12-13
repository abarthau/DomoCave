/* Outils communs aux tests : démarre un vrai serveur sur un port libre avec un dossier de données temporaire. */
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const ROOT = path.join(__dirname, '..');

const freePort = () => new Promise((ok, ko) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); s.on('error', ko); });

async function startServer(env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cave-test-')), port = await freePort();
  const child = spawn(process.execPath, [path.join(ROOT, 'server.js')], { cwd: ROOT, env: { ...process.env, DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', CAVE_PASSWORD: '', ...env }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) { try { const r = await fetch(base + '/healthz'); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  const call = async (method, url, body, headers = {}) => {
    const r = await fetch(base + url, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    let json = null; const text = await r.text(); try { json = JSON.parse(text); } catch {}
    return { status: r.status, json, text, headers: r.headers };
  };
  return { base, dir, call, stop: () => { child.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} } };
}
module.exports = { startServer, ROOT };
