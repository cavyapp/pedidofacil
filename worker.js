/* Serviço do Pedido Fácil: Cloudflare Worker, plano grátis.
   POST /checkout   link do Mercado Pago para assinar        POST /webhook  aviso de pagamento
   POST /conferir   procura pagamentos da conta que entrou   POST /novo     avisa a loja que chegou pedido
   POST /push/...   liga e desliga o aviso no aparelho       POST /admin    cópias de segurança (só o administrador)
   Toda madrugada: confere pagamentos e guarda uma cópia do banco no KV. */
export const PLANOS = {
  ass: { n: 'Pedido Fácil, assinatura mensal', v: 99.9, meses: 1, renova: true },
  m1: { n: 'Pedido Fácil, 1 mês', v: 99.9, meses: 1 },
  m3: { n: 'Pedido Fácil, 3 meses', v: 266.9, meses: 3 },
  m12: { n: 'Pedido Fácil, 12 meses', v: 999.9, meses: 12 }
};
const ADMIN = 'cavy.suporte@gmail.com';
const enc = new TextEncoder(), b64u = (b) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), obj = (s) => JSON.parse(new TextDecoder().decode(deb64(s)));

export async function quemE(token, projeto) { // confere o login do Firebase
  const [h, p, s] = String(token || '').split('.'); if (!s) return null; const cab = obj(h), c = obj(p), t = Date.now() / 1000;
  if (cab.alg !== 'RS256' || c.aud !== projeto || c.iss !== 'https://securetoken.google.com/' + projeto || !(c.exp > t) || !(c.iat <= t + 300) || !c.sub) return null;
  const { keys } = await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com', { cf: { cacheTtl: 3600 } })).json(), jwk = keys.find((k) => k.kid === cab.kid); if (!jwk) return null;
  const k = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, deb64(s), enc.encode(h + '.' + p))) ? { uid: c.sub, email: c.email, admin: c.email_verified === true && String(c.email).toLowerCase() === ADMIN } : null;
}
let tk = { ate: 0 };
async function google(env) {
  if (tk.ate > Date.now()) return tk.v; const c = JSON.parse(env.FIREBASE_SA), t = Math.floor(Date.now() / 1000);
  const base = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 }));
  const k = await crypto.subtle.importKey('pkcs8', deb64(c.private_key.replace(/-----[^-]+-----|\s/g, '')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: base + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, enc.encode(base))) }) });
  const j = await r.json(); if (!j.access_token) throw new Error('google ' + r.status); tk = { v: j.access_token, ate: Date.now() + 3e6 }; return tk.v;
}
const pede = async (env, caminho, corpo) => fetch(`https://firestore.googleapis.com/v1/projects/${env.PROJETO}/databases/(default)/documents${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + await google(env), 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo) });
async function banco(env, caminho, corpo) {
  const r = await pede(env, caminho, corpo); if (r.status === 404 && !corpo) return null; return { ok: r.ok, status: r.status, j: await r.json() };
}
const mp = async (env, caminho, corpo, chave) => { const r = await fetch('https://api.mercadopago.com' + caminho, { method: corpo ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + env.MP_TOKEN, 'Content-Type': 'application/json', ...(chave ? { 'X-Idempotency-Key': chave } : {}) }, body: corpo && JSON.stringify(corpo) }); if (!r.ok) throw new Error(`mp ${caminho.split('?')[0]} ${r.status}`); return r.json(); };

export function somaMeses(ms, n) { const d = new Date(ms), dia = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(dia, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.getTime(); }
export async function assinaturaOk(req, url, segredo) {
  const p = Object.fromEntries((req.headers.get('x-signature') || '').split(',').map((x) => x.trim().split('='))), id = (url.searchParams.get('data.id') || '').toLowerCase(), rid = req.headers.get('x-request-id');
  if (!p.ts || !p.v1 || !segredo) return false;
  const texto = (id ? `id:${id};` : '') + (rid ? `request-id:${rid};` : '') + `ts:${p.ts};`, k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const v = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(texto)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  let d = v.length ^ p.v1.length; for (let i = 0; i < v.length; i++) d |= v.charCodeAt(i) ^ p.v1.charCodeAt(i); return d === 0;
}
// soma o tempo pago; o registro em pagamentos/{id} garante que o mesmo aviso não conte duas vezes
async function credita(env, idPag, ref, valor) {
  const [app, uid, plano] = String(ref || '').split('|'), P = Object.hasOwn(PLANOS, plano) && PLANOS[plano]; if (app !== 'pf') return; if (!/^[\w-]{6,128}$/.test(uid) || !P || !(valor >= P.v - 0.01)) return console.log('ignorado', idPag);
  const raiz = `projects/${env.PROJETO}/databases/(default)/documents`;
  for (let i = 0; i < 4; i++) {
    const a = await banco(env, '/assin/' + uid); if (a && !a.ok) throw new Error('assin ' + a.status); if (!a) return console.log('conta não existe', idPag);
    const de = Date.parse(a.j.fields.ate?.timestampValue || 0), ate = somaMeses(Math.max(Date.now(), de), P.meses), u = await banco(env, '/users/' + uid), slug = u?.j.fields?.slug?.stringValue;
    const w = [
      { update: { name: `${raiz}/pagamentos/${idPag}`, fields: { uid: { stringValue: uid }, plano: { stringValue: plano }, valor: { doubleValue: valor }, em: { timestampValue: new Date().toISOString() } } }, currentDocument: { exists: false } },
      { update: { name: `${raiz}/assin/${uid}`, fields: { ate: { timestampValue: new Date(ate).toISOString() }, plano: { stringValue: 'pago' } } }, updateMask: { fieldPaths: ['ate', 'plano'] }, currentDocument: { updateTime: a.j.updateTime } }
    ];
    if (slug && await banco(env, '/lojas/' + slug)) w.push({ update: { name: `${raiz}/lojas/${slug}`, fields: { ate: { integerValue: String(ate) } } }, updateMask: { fieldPaths: ['ate'] }, currentDocument: { exists: true } });
    const r = await banco(env, ':commit', { writes: w }); if (r.ok) return;
    const ja = await banco(env, '/pagamentos/' + idPag); if (ja?.ok) return; // aviso repetido
  }
  throw new Error('não gravou ' + idPag);
}
// procura no Mercado Pago o que foi aprovado; cobre renovação automática e aviso perdido
async function procura(env, q) { const j = await mp(env, `/v1/payments/search?status=approved&sort=date_approved&criteria=desc&limit=50&${q}`); for (const p of j.results || []) if (p.currency_id === 'BRL' && String(p.external_reference).startsWith('pf|')) { if (!(await banco(env, '/pagamentos/' + p.id))) await credita(env, String(p.id), p.external_reference, p.transaction_amount); } }

/* ---------- cópia de segurança ---------- */
const diaBR = (ms = Date.now()) => new Date(ms - 108e5).toISOString().slice(0, 10), GUARDA = 35 * 86400;
const consulta = (col, todos, x = {}) => ({ structuredQuery: { from: [{ collectionId: col, allDescendants: todos }], ...x } });
async function guarda(env, chave, r, ttl) { if (!r.ok) throw new Error(`${chave} ${r.status}`); await env.KV.put(chave, r.body, ttl ? { expirationTtl: ttl } : undefined); }
// a resposta do banco vai direto para o KV, sem abrir: quase não gasta processador
export async function copia(env) {
  const dia = diaBR(), erros = [], faz = async (n, f) => { try { await f(); } catch (e) { erros.push(n + ': ' + e.message); } }; let ids = [];
  await faz('contas', async () => { const r = await pede(env, ':runQuery', consulta('users', false, { select: { fields: [{ fieldPath: '__name__' }] } })); if (!r.ok) throw new Error(r.status); ids = (await r.json()).map((x) => x.document?.name.split('/').pop()).filter(Boolean); });
  for (const [c, todos] of [['users', false], ['assin', false], ['lojas', false], ['pagamentos', false], ['dados', true], ['pedidos', true]]) await faz(c, async () => guarda(env, `b/${dia}/${c}`, await pede(env, ':runQuery', consulta(c, todos)), GUARDA));
  // vendas encerradas ficam guardadas para sempre, um arquivo por dia
  const raiz = `projects/${env.PROJETO}/databases/(default)/documents`;
  if (ids.length) for (const v of [1, 2]) { const d = diaBR(Date.now() - v * 864e5); await faz('vendas ' + d, async () => guarda(env, 'b/vendas/' + d, await pede(env, ':batchGet', { documents: ids.map((u) => `${raiz}/users/${u}/hist/${d}`) }))); }
  // fotos: cada conta uma vez por semana, com as duas últimas versões
  const sem = Math.floor(Date.now() / 864e5), vez = ids.filter((_, i) => i % 7 === sem % 7).slice(0, 25);
  for (const u of vez) await faz('fotos', async () => guarda(env, `b/fotos/${u}/${Math.floor(sem / 7) % 2}`, await pede(env, `/fotos/${u}:runQuery`, consulta('p', false))));
  const s = { dia, em: Date.now(), contas: ids.length, fotos: vez.length, erros }; await env.KV.put('b/ultimo', JSON.stringify(s)); if (erros.length) console.error('cópia', erros.join('; ')); return s;
}

/* ---------- aviso de pedido com o app fechado ---------- */
const SERVICOS = /^https:\/\/([\w-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)\//;
async function vapid(env) { let v = await env.KV.get('vapid', 'json'); if (!v) { const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); v = { jwk: await crypto.subtle.exportKey('jwk', k.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)) }; await env.KV.put('vapid', JSON.stringify(v)); } return v; }
async function empurra(env, uid) {
  const l = await env.KV.get('p/' + uid, 'json') || []; if (!l.length) return 0; const v = await vapid(env), k = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), jwt = {}; const morto = [];
  await Promise.all(l.map(async (e) => { const o = new URL(e).origin; jwt[o] = jwt[o] || (async () => { const b = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64u(JSON.stringify({ aud: o, exp: Math.floor(Date.now() / 1000) + 36e3, sub: 'mailto:' + ADMIN })); return b + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(b))); })(); const r = await fetch(e, { method: 'POST', headers: { Authorization: `vapid t=${await jwt[o]}, k=${v.pub}`, TTL: '3600', Urgency: 'high', 'Content-Length': '0' } }).catch(() => null); if (r && (r.status === 404 || r.status === 410)) morto.push(e); }));
  if (morto.length) await env.KV.put('p/' + uid, JSON.stringify(l.filter((x) => !morto.includes(x)))); return l.length - morto.length;
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil((async () => { if (env.MP_TOKEN && env.FIREBASE_SA) await procura(env, 'range=date_approved&begin_date=NOW-3DAYS&end_date=NOW').catch((e) => console.error(e.message)); if (env.FIREBASE_SA) await copia(env); })()); },
  async fetch(req, env) {
    const url = new URL(req.url), cors = { 'Access-Control-Allow-Origin': env.SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' }, resp = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors }); if (req.method !== 'POST') return resp({ ok: true, pagamento: !!(env.MP_TOKEN && env.FIREBASE_SA), copia: !!env.FIREBASE_SA });
    const corpo = async () => { const b = await req.json().catch(() => ({})); return [b, await quemE(b.idToken, env.PROJETO).catch(() => null)]; };
    try {
      if (url.pathname === '/checkout') {
        const b = await req.json().catch(() => ({})), u = await quemE(b.idToken, env.PROJETO).catch(() => null), P = Object.hasOwn(PLANOS, b.plano) && PLANOS[b.plano]; if (!u) return resp({ erro: 'login' }, 401); if (!P) return resp({ erro: 'plano' }, 400);
        const ref = `pf|${u.uid}|${b.plano}`, volta = env.SITE + '/#conta';
        if (P.renova) return resp({ url: (await mp(env, '/preapproval', { reason: P.n, external_reference: ref, payer_email: u.email, back_url: volta, status: 'pending', auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: P.v, currency_id: 'BRL' } }, crypto.randomUUID())).init_point });
        return resp({ url: (await mp(env, '/checkout/preferences', { items: [{ id: b.plano, title: P.n, quantity: 1, unit_price: P.v, currency_id: 'BRL' }], payer: { email: u.email }, external_reference: ref, notification_url: url.origin + '/webhook?source_news=webhooks', back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved', statement_descriptor: 'PEDIDOFACIL' }, crypto.randomUUID())).init_point });
      }
      if (url.pathname === '/conferir') { const [, u] = await corpo(); if (!u) return resp({ erro: 'login' }, 401); for (const p in PLANOS) await procura(env, 'external_reference=' + encodeURIComponent(`pf|${u.uid}|${p}`)); return resp({ ok: true }); }
      if (url.pathname === '/push/chave') return resp({ k: (await vapid(env)).pub });
      if (url.pathname === '/push/ligar' || url.pathname === '/push/desligar') {
        const [b, u] = await corpo(), e = String(b.endpoint || ''); if (!u) return resp({ erro: 'login' }, 401); if (!SERVICOS.test(e) || e.length > 1000) return resp({ erro: 'endereço' }, 400);
        const l = await env.KV.get('p/' + u.uid, 'json') || [], n = l.filter((x) => x !== e); if (url.pathname === '/push/ligar') n.unshift(e); if (l[0] !== n[0] || l.length !== n.length) await env.KV.put('p/' + u.uid, JSON.stringify(n.slice(0, 8))); return resp({ ok: true });
      }
      // qualquer um pode chamar, mas só avisa se o pedido existe mesmo, acabou de chegar e ainda não foi avisado
      if (url.pathname === '/novo') {
        const { id } = await req.json().catch(() => ({})); if (!/^[a-z0-9]{12,40}$/.test(id || '')) return resp({ erro: 'pedido' }, 400); const ja = new Request('https://avisado.pedidofacil/' + id); if (await caches.default.match(ja)) return resp({ ok: true });
        const r = await fetch(`https://firestore.googleapis.com/v1/projects/${env.PROJETO}/databases/(default)/documents/status/${id}`); if (!r.ok) return resp({ erro: 'pedido' }, 404); const s = await r.json(); if (s.fields?.st?.stringValue !== 'novo' || Date.now() - Date.parse(s.createTime) > 6e5) return resp({ ok: true });
        await caches.default.put(ja, new Response('1', { headers: { 'Cache-Control': 'max-age=1200' } })); await empurra(env, s.fields.uid.stringValue); return resp({ ok: true });
      }
      if (url.pathname === '/admin') {
        const [b, u] = await corpo(); if (!u?.admin) return resp({ erro: 'só o administrador' }, 403);
        if (b.acao === 'lista') { const [l, x] = await Promise.all([env.KV.list({ prefix: 'b/' }), env.KV.get('b/ultimo', 'json')]); return resp({ ultimo: x, chaves: l.keys.map((k) => k.name) }); }
        if (b.acao === 'baixa' && /^b\/[\w/-]+$/.test(b.chave)) { const v = await env.KV.get(b.chave, 'stream'); return v ? new Response(v, { headers: { 'Content-Type': 'application/json', ...cors } }) : resp({ erro: 'não achei' }, 404); }
        if (b.acao === 'copia') return env.FIREBASE_SA ? resp(await copia(env)) : resp({ erro: 'Falta a senha FIREBASE_SA no Cloudflare.' }, 400);
        if (b.acao === 'volta' && /^[\w-]{6,128}$/.test(b.uid) && Array.isArray(b.docs) && b.docs.length < 60) { // devolve os cadastros de uma conta
          const base = `projects/${env.PROJETO}/databases/(default)/documents/users/${b.uid}`; if (!b.docs.every((d) => d.name === base || (d.name.startsWith(base + '/dados/') && /^[\w-]+$/.test(d.name.slice(base.length + 7))))) return resp({ erro: 'documento' }, 400);
          const c = await banco(env, ':commit', { writes: b.docs.map((d) => ({ update: { name: d.name, fields: d.fields } })) }); return resp({ ok: c.ok }, c.ok ? 200 : 500);
        }
        return resp({ erro: 'ação' }, 400);
      }
      if (url.pathname === '/webhook') {
        // sem MP_WEBHOOK também é seguro: o aviso só traz um número, e o valor é sempre lido no Mercado Pago
        if (env.MP_WEBHOOK && !(await assinaturaOk(req, url, env.MP_WEBHOOK))) return resp({ erro: 'assinatura' }, 401);
        const tipo = url.searchParams.get('type') || url.searchParams.get('topic'), id = url.searchParams.get('data.id'); if (!/^\w+$/.test(id || '')) return resp({ ok: true });
        if (tipo === 'payment') { const p = await mp(env, '/v1/payments/' + id); if (p.status === 'approved' && p.currency_id === 'BRL') await credita(env, String(p.id), p.external_reference, p.transaction_amount); }
        if (tipo === 'subscription_authorized_payment') { const a = await mp(env, '/authorized_payments/' + id); if (a.payment?.status === 'approved') { const s = await mp(env, '/preapproval/' + a.preapproval_id); await credita(env, String(a.payment.id), s.external_reference, a.transaction_amount); } }
        return resp({ ok: true });
      }
      return resp({ erro: 'não existe' }, 404);
    } catch (e) { console.error(e.message); return resp({ erro: 'tente de novo' }, 500); } // com 500 o Mercado Pago avisa de novo mais tarde
  }
};
