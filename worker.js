/* Assinatura do Pedido Fácil: Cloudflare Worker + Mercado Pago.
   POST /checkout  o app pede o link de pagamento
   POST /webhook   o Mercado Pago avisa que o dinheiro caiu; aqui o acesso é estendido */
export const PLANOS = {
  ass: { n: 'Pedido Fácil, assinatura mensal', v: 49.9, meses: 1, renova: true },
  m1: { n: 'Pedido Fácil, 1 mês', v: 49.9, meses: 1 },
  m3: { n: 'Pedido Fácil, 3 meses', v: 134.9, meses: 3 },
  m12: { n: 'Pedido Fácil, 12 meses', v: 499.9, meses: 12 }
};
const enc = new TextEncoder(), b64u = (b) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), obj = (s) => JSON.parse(new TextDecoder().decode(deb64(s)));

export async function quemE(token, projeto) { // confere o login do Firebase
  const [h, p, s] = String(token || '').split('.'); if (!s) return null; const cab = obj(h), c = obj(p), t = Date.now() / 1000;
  if (cab.alg !== 'RS256' || c.aud !== projeto || c.iss !== 'https://securetoken.google.com/' + projeto || !(c.exp > t) || !(c.iat <= t + 300) || !c.sub) return null;
  const { keys } = await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com', { cf: { cacheTtl: 3600 } })).json(), jwk = keys.find((k) => k.kid === cab.kid); if (!jwk) return null;
  const k = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, deb64(s), enc.encode(h + '.' + p))) ? { uid: c.sub, email: c.email } : null;
}
let tk = { ate: 0 };
async function google(env) {
  if (tk.ate > Date.now()) return tk.v; const c = JSON.parse(env.GOOGLE_CONTA), t = Math.floor(Date.now() / 1000);
  const base = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 }));
  const k = await crypto.subtle.importKey('pkcs8', deb64(c.private_key.replace(/-----[^-]+-----|\s/g, '')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: base + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, enc.encode(base))) }) });
  const j = await r.json(); if (!j.access_token) throw new Error('google ' + r.status); tk = { v: j.access_token, ate: Date.now() + 3e6 }; return tk.v;
}
async function banco(env, caminho, corpo) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${env.PROJETO}/databases/(default)/documents${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + await google(env), 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo) });
  if (r.status === 404 && !corpo) return null; return { ok: r.ok, status: r.status, j: await r.json() };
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
  const [uid, plano] = String(ref || '').split('|'), P = PLANOS[plano]; if (!/^[\w-]{6,128}$/.test(uid) || !P || !(valor >= P.v - 0.01)) return console.log('ignorado', idPag);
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
export default {
  async fetch(req, env) {
    const url = new URL(req.url), cors = { 'Access-Control-Allow-Origin': env.SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' }, resp = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors }); if (req.method !== 'POST') return resp({ ok: true });
    try {
      if (url.pathname === '/checkout') {
        const b = await req.json().catch(() => ({})), u = await quemE(b.idToken, env.PROJETO).catch(() => null), P = Object.hasOwn(PLANOS, b.plano) && PLANOS[b.plano]; if (!u) return resp({ erro: 'login' }, 401); if (!P) return resp({ erro: 'plano' }, 400);
        const ref = `${u.uid}|${b.plano}`, volta = env.SITE + '/#conta';
        if (P.renova) return resp({ url: (await mp(env, '/preapproval', { reason: P.n, external_reference: ref, payer_email: u.email, back_url: volta, status: 'pending', auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: P.v, currency_id: 'BRL' } }, crypto.randomUUID())).init_point });
        return resp({ url: (await mp(env, '/checkout/preferences', { items: [{ id: b.plano, title: P.n, quantity: 1, unit_price: P.v, currency_id: 'BRL' }], payer: { email: u.email }, external_reference: ref, notification_url: url.origin + '/webhook?source_news=webhooks', back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved', statement_descriptor: 'PEDIDOFACIL' }, crypto.randomUUID())).init_point });
      }
      if (url.pathname === '/webhook') {
        if (!(await assinaturaOk(req, url, env.MP_WEBHOOK))) return resp({ erro: 'assinatura' }, 401);
        const tipo = url.searchParams.get('type') || url.searchParams.get('topic'), id = url.searchParams.get('data.id'); if (!/^\w+$/.test(id || '')) return resp({ ok: true });
        if (tipo === 'payment') { const p = await mp(env, '/v1/payments/' + id); if (p.status === 'approved' && p.currency_id === 'BRL') await credita(env, String(p.id), p.external_reference, p.transaction_amount); }
        if (tipo === 'subscription_authorized_payment') { const a = await mp(env, '/authorized_payments/' + id); if (a.payment?.status === 'approved') { const s = await mp(env, '/preapproval/' + a.preapproval_id); await credita(env, String(a.payment.id), s.external_reference, a.transaction_amount); } }
        return resp({ ok: true });
      }
      return resp({ erro: 'não existe' }, 404);
    } catch (e) { console.error(e.message); return resp({ erro: 'tente de novo' }, 500); } // com 500 o Mercado Pago avisa de novo mais tarde
  }
};
