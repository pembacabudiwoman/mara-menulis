// Universeku: sinkron antar perangkat + (opsional) kode akses per pembeli.
// Cloudflare Pages advanced mode. Penyimpanan: Workers KV, binding bernama IALA.
//  - Tanpa variabel ADMIN_KEY  : app terbuka (kode 0000 di layar login app), sinkron memakai kode sinkron.
//  - Dengan variabel ADMIN_KEY : app hanya bisa dibuka dengan kode akses pembeli. Kelola di /admin.
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
async function sha(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const cookie = (req, n) => { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };
const memo = new Map(), fails = new Map();
async function checkCode(env, raw) {
  const code = norm(raw); if (code.length < 8) return null;
  const h = await sha('ac|' + code), m = memo.get(h);
  if (m && Date.now() - m.t < 60000) return m.rec;
  let rec = null; const s = await env.IALA.get('ac:' + h);
  if (s) { try { rec = JSON.parse(s); } catch (e) { rec = null; } }
  if (rec && (rec.revoked || (rec.exp && Date.now() > rec.exp))) rec = null;
  memo.set(h, { rec, t: Date.now() }); return rec;
}
function newCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(10));
  const s = [...r].map(x => A[x % A.length]).join(''); return 'UNV-' + s.slice(0, 5) + '-' + s.slice(5);
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PAGE = (title, body, extra = '') => new Response('<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + title + '</title><style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 -apple-system,Inter,system-ui,sans-serif;background:linear-gradient(160deg,#ffe3cf,#e9d3f2 55%,#cfe3f7);min-height:100vh;color:#261e24;display:flex;justify-content:center;padding:24px}.box{width:100%;max-width:440px;background:rgba(255,255,255,.88);border-radius:26px;padding:28px 24px;box-shadow:0 14px 50px rgba(80,40,80,.18);align-self:flex-start;margin-top:8vh}h1{margin:0 0 6px;font:italic 700 34px Georgia,serif;color:#d97706}p{margin:6px 0 16px;color:#6b5f66}input{width:100%;padding:15px 16px;font-size:18px;border:1.5px solid #e2d6d0;border-radius:14px;background:#fff;letter-spacing:1px;text-transform:uppercase}button{width:100%;margin-top:12px;padding:15px;font-size:18px;font-weight:700;color:#fff;background:#d97706;border:0;border-radius:14px}.e{color:#c0243c;min-height:22px;margin-top:10px;font-size:15px}small{color:#8a7d84}' + extra + '</style></head><body>' + body + '</body></html>', { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-login': '1' } });
const LOGIN = env => PAGE('Universeku', `<div class="box"><h1>Universeku</h1><p>Masukkan kode akses yang kamu terima setelah pembayaran.</p><form id="f"><input id="c" placeholder="UNV-XXXXX-XXXXX" autocomplete="off" autocapitalize="characters" autofocus><button>Masuk</button></form><div class="e" id="e"></div><small>${esc(env.CONTACT_TEXT || 'Belum punya kode? Hubungi pembuat app.')}</small></div><script>
var f=document.getElementById('f'),c=document.getElementById('c'),er=document.getElementById('e');
f.onsubmit=async function(ev){ev.preventDefault();var bt=f.querySelector('button');bt.disabled=true;er.textContent='';
try{var r=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:c.value})});
if(r.ok){location.reload();return}
er.textContent=r.status==429?'Terlalu banyak percobaan. Coba lagi nanti.':'Kode tidak dikenali atau sudah tidak aktif.'}
catch(x){er.textContent='Tidak ada koneksi.'}bt.disabled=false};
</script>`);
const ADMIN = () => PAGE('Admin Universeku', `<div class="box" style="max-width:640px"><h1>Admin</h1><p>Buat dan cabut kode akses pembeli.</p>
<div id="lg"><input id="k" type="password" placeholder="Kunci admin" style="text-transform:none"><button id="go">Masuk</button></div>
<div id="ap" style="display:none"><input id="n" placeholder="Nama pembeli / catatan" style="text-transform:none;margin-bottom:8px"><input id="d" type="number" placeholder="Masa aktif (hari), kosongkan = selamanya" style="text-transform:none"><button id="mk">Buat kode baru</button><div class="e" id="m"></div><div id="ls"></div></div></div>
<script>
var $=function(i){return document.getElementById(i)},K=sessionStorage.getItem('ak')||'';
async function api(p,b){var r=await fetch('/api/admin/'+p,{method:b?'POST':'GET',headers:{'x-admin-key':K,'content-type':'application/json'},body:b?JSON.stringify(b):undefined});
if(r.status==401){sessionStorage.removeItem('ak');K='';$('lg').style.display='';$('ap').style.display='none';throw 0}return r.json()}
function fmt(t){return t?new Date(t).toLocaleDateString('id-ID'):'selamanya'}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
async function load(){var j=await api('list');$('lg').style.display='none';$('ap').style.display='';
$('ls').innerHTML=j.items.map(function(x){var st=x.revoked?'dicabut':(x.exp&&Date.now()>x.exp?'kedaluwarsa':'aktif');
return '<div style="border-top:1px solid #eadfd8;padding:12px 0"><b style="font-family:monospace;font-size:17px">'+esc(x.code)+'</b> <small>('+st+')</small><br><small>'+esc(x.name||'-')+' · dibuat '+fmt(x.created)+' · berlaku '+fmt(x.exp)+'</small><br>'
+'<button data-a="cp" data-c="'+esc(x.code)+'" style="width:auto;padding:7px 12px;font-size:14px;margin:6px 6px 0 0">Salin</button>'
+'<button data-a="up" data-r="'+(x.revoked?'0':'1')+'" data-c="'+esc(x.code)+'" style="width:auto;padding:7px 12px;font-size:14px;margin:6px 6px 0 0;background:#8a7d84">'+(x.revoked?'Aktifkan':'Cabut')+'</button>'
+'<button data-a="del" data-c="'+esc(x.code)+'" style="width:auto;padding:7px 12px;font-size:14px;margin:6px 0 0;background:#c0243c">Hapus</button></div>'}).join('')||'<small>Belum ada kode.</small>'}
document.addEventListener('click',async function(e){var t=e.target.closest('button[data-a]');if(!t)return;var c=t.dataset.c;
if(t.dataset.a=='cp'){try{await navigator.clipboard.writeText(c)}catch(x){}$('m').textContent='Disalin: '+c}
else if(t.dataset.a=='up'){await api('update',{code:c,revoked:t.dataset.r=='1'});load()}
else if(t.dataset.a=='del'&&confirm('Hapus kode '+c+'?')){await api('update',{code:c,del:true});load()}});
$('go').onclick=function(){K=$('k').value;sessionStorage.setItem('ak',K);load().catch(function(){$('m').textContent='Kunci admin salah.'})};
$('mk').onclick=async function(){var j=await api('create',{name:$('n').value,days:+$('d').value||0});$('m').textContent='Kode baru: '+j.code+' (disalin)';try{await navigator.clipboard.writeText(j.code)}catch(e){}$('n').value='';load()};
if(K)load().catch(function(){});
</script>`);
export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    const hasKv = !!(env && env.IALA), gated = hasKv && !!env.ADMIN_KEY;
    let ok = !gated;
    if (gated && !(p.startsWith('/api/admin/') || p === '/admin' || p === '/api/login')) { ok = !!(await checkCode(env, cookie(req, 'ak'))); }
    if (p === '/api/ping') return J({ ok: true, kv: hasKv, gated });
    if (p === '/api/logout') return J({ ok: true }, 200, { 'set-cookie': 'ak=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' });
    if (p === '/api/login' && req.method === 'POST') {
      if (!gated) return J({ ok: true });
      const ip = req.headers.get('cf-connecting-ip') || 'x', f = fails.get(ip) || { n: 0, t: Date.now() };
      if (Date.now() - f.t > 600000) { f.n = 0; f.t = Date.now(); }
      if (f.n >= 8) return J({ error: 'limit' }, 429);
      let b = {}; try { b = await req.json(); } catch (e) {}
      const rec = await checkCode(env, b.code);
      if (!rec) { f.n++; fails.set(ip, f); return J({ error: 'kode' }, 401); }
      return J({ ok: true }, 200, { 'set-cookie': 'ak=' + norm(b.code) + '; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax' });
    }
    if (p === '/admin') return env.ADMIN_KEY ? ADMIN() : new Response('Admin belum aktif: isi variabel ADMIN_KEY di Cloudflare.', { status: 404 });
    if (p.startsWith('/api/admin/')) {
      if (!hasKv || !env.ADMIN_KEY) return J({ error: 'kv' }, 503);
      if ((await sha('adm|' + (req.headers.get('x-admin-key') || ''))) !== (await sha('adm|' + env.ADMIN_KEY))) return J({ error: 'admin' }, 401);
      if (p === '/api/admin/list') {
        const out = []; let cur;
        do { const l = await env.IALA.list({ prefix: 'ac:', cursor: cur }); for (const k of l.keys) { const s = await env.IALA.get(k.name); try { out.push(JSON.parse(s)); } catch (e) {} } cur = l.list_complete ? undefined : l.cursor; } while (cur);
        out.sort((a, b) => (b.created || 0) - (a.created || 0)); return J({ items: out });
      }
      let b = {}; try { b = await req.json(); } catch (e) {}
      if (p === '/api/admin/create') {
        const code = newCode(), rec = { code, name: String(b.name || '').slice(0, 80), created: Date.now(), exp: b.days > 0 ? Date.now() + b.days * 864e5 : 0, revoked: false };
        await env.IALA.put('ac:' + await sha('ac|' + norm(code)), JSON.stringify(rec)); return J(rec);
      }
      if (p === '/api/admin/update') {
        const key = 'ac:' + await sha('ac|' + norm(b.code)), s = await env.IALA.get(key); if (!s) return J({ error: 'tidak ada' }, 404);
        if (b.del) await env.IALA.delete(key); else { const r = JSON.parse(s); r.revoked = !!b.revoked; await env.IALA.put(key, JSON.stringify(r)); }
        memo.clear(); return J({ ok: true });
      }
      return J({ error: 'x' }, 404);
    }
    if (u.pathname === '/api/data') {
      if (!env || !env.IALA) return J({ error: 'kv' }, 503);
      if (gated && !ok) return J({ error: 'akses' }, 401);
      const code = (req.headers.get('x-sync-key') || '').trim();
      if (code.replace(/[^A-Za-z0-9]/g, '').length < 10) return J({ error: 'kode' }, 401);
      const key = 'd:' + await sha('iala|' + code);
      if (req.method === 'GET') {
        const g = await env.IALA.getWithMetadata(key, { type: 'stream' });
        if (!g.value) return J({ empty: true }, 404);
        const m = g.metadata || {};
        const since = u.searchParams.get('since');
        if (since !== null && String(m.rev) === since) { try { await g.value.cancel(); } catch (e) {} return J({ same: true, rev: m.rev, ts: m.ts }); }
        return new Response(g.value, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (req.method === 'PUT') {
        const len = +req.headers.get('content-length') || 0;
        if (len > 26 * 1024 * 1024) return J({ error: 'besar' }, 413);
        let b; try { b = await req.json(); } catch (e) { return J({ error: 'json' }, 400); }
        if (!b || !b.data || !b.data.universes) return J({ error: 'data' }, 400);
        const cur = await env.IALA.getWithMetadata(key, { type: 'stream' });
        const m = cur.metadata || {};
        if (cur.value) { try { await cur.value.cancel(); } catch (e) {} }
        if (cur.value && !b.force && (m.rev || 0) !== (b.base || 0)) return J({ conflict: true, rev: m.rev, ts: m.ts }, 409);
        const rev = (m.rev || 0) + 1, ts = Date.now();
        await env.IALA.put(key, JSON.stringify({ rev, ts, data: b.data }), { metadata: { rev, ts } });
        return J({ ok: true, rev, ts });
      }
      return J({ error: 'method' }, 405);
    }
    if (gated && req.method === 'GET' && (p === '/' || p === '/index.html')) {
      if (!ok) return LOGIN(env);
      const r = await env.ASSETS.fetch(req), h = new Headers(r.headers); h.set('cache-control', 'no-store'); h.delete('content-length');
      const html = (await r.text()).replace('<head>', "<head><script>try{localStorage.setItem('iala-unlock','1')}catch(e){}</script>");
      return new Response(html, { status: r.status, headers: h });
    }
    return env.ASSETS.fetch(req);
  }
};
