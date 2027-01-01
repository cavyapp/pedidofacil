/* Serviço do Pedido Fácil: Cloudflare Worker, plano grátis.
   POST /checkout   link do Mercado Pago para assinar        POST /webhook  aviso de pagamento
   POST /conferir   procura pagamentos da conta que entrou   POST /novo     avisa a loja que chegou pedido
   POST /push/...   liga e desliga o aviso no aparelho       POST /admin    cópias de segurança (só o administrador)
   POST /loja/...   a loja liga a empresa que confirma o pagamento dos pedidos dela (InfinitePay ou Mercado Pago)
   POST /pagar      cria a cobrança de um pedido            POST /pago     confere se um pedido foi pago
   POST /editar     a loja muda os itens de um pedido que já chegou
   GET  /c/{loja}   cópia pública do cardápio, 1 minuto     GET  /f/{uid}/{n}  fotos, que só mudam com a versão
   Toda madrugada: confere pagamentos e guarda uma cópia do banco no KV. */
// digital_currency e consumer_credits: o crédito do próprio Mercado Pago, que parcela com juros altos; fica fora de todos os planos
// só se vende o mensal. Os planos com "saiu" ficam aqui para creditar quem já tinha pago ou aberto o pagamento
export const PLANOS = {
  ass: { n: 'Pedido Fácil, assinatura mensal', v: 99.9, meses: 1, renova: true },
  m1: { n: 'Pedido Fácil, 1 mês no Pix', v: 99.9, meses: 1, vezes: 1, sem: ['credit_card', 'debit_card', 'prepaid_card', 'ticket', 'atm'] },
  m1c: { n: 'Pedido Fácil, 1 mês no cartão', v: 99.9, meses: 1, vezes: 1, sem: ['bank_transfer', 'ticket', 'atm'] },
  m3: { n: 'Pedido Fácil, 3 meses', v: 279.9, min: 266.9, meses: 3, vezes: 1, saiu: true },
  m12: { n: 'Pedido Fácil, 12 meses no Pix', v: 999.9, meses: 12, saiu: true, vezes: 1, sem: ['credit_card', 'debit_card', 'prepaid_card', 'ticket', 'atm'] },
  m12c: { n: 'Pedido Fácil, 12 meses no cartão', v: 1078.8, meses: 12, saiu: true, vezes: 12, sem: ['bank_transfer', 'debit_card', 'prepaid_card', 'ticket', 'atm'] } // 12x de 89,90; o sem juros é ligado na conta do Mercado Pago
};
const ADMIN = 'cavy.suporte@gmail.com';
const enc = new TextEncoder(), b64u = (b) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), obj = (s) => JSON.parse(new TextDecoder().decode(deb64(s)));

export async function quemE(token, projeto) { // confere o login do Firebase
  const [h, p, s] = String(token || '').split('.'); if (!s) return null; const cab = obj(h), c = obj(p), t = Date.now() / 1000;
  if (cab.alg !== 'RS256' || c.aud !== projeto || c.iss !== 'https://securetoken.google.com/' + projeto || !(c.exp > t) || !(c.iat <= t + 300) || !c.sub) return null;
  const { keys } = await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com', { cf: { cacheTtl: 3600 } })).json(), jwk = keys.find((k) => k.kid === cab.kid); if (!jwk) return null;
  const k = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, deb64(s), enc.encode(h + '.' + p))) ? { uid: c.sub, email: c.email, mail: c.email_verified === true ? String(c.email || '').toLowerCase() : '', admin: c.email_verified === true && String(c.email).toLowerCase() === ADMIN } : null;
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
const mp = async (env, caminho, corpo, chave, token) => { const r = await fetch('https://api.mercadopago.com' + caminho, { method: corpo ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + (token || env.MP_TOKEN), 'Content-Type': 'application/json', ...(chave ? { 'X-Idempotency-Key': chave } : {}) }, body: corpo && JSON.stringify(corpo) }); if (!r.ok) throw new Error(`mp ${caminho.split('?')[0]} ${r.status}`); return r.json(); };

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
  const [app, uid, plano] = String(ref || '').split('|'), P = Object.hasOwn(PLANOS, plano) && PLANOS[plano]; if (app !== 'pf') return; if (!/^[\w-]{6,128}$/.test(uid) || !P || !(valor >= (P.min || P.v) - 0.01)) return console.log('ignorado', idPag);
  const raiz = `projects/${env.PROJETO}/databases/(default)/documents`;
  for (let i = 0; i < 4; i++) {
    const a = await banco(env, '/assin/' + uid); if (a && !a.ok) throw new Error('assin ' + a.status); if (!a) return console.log('conta não existe', idPag);
    const de = Date.parse(a.j.fields.ate?.timestampValue || 0), // a assinatura mensal ganha 3 dias de folga: a cobrança seguinte pode cair horas depois do vencimento, e a loja não pode sair do ar
      ate = Math.max(somaMeses(Math.max(Date.now(), de), P.meses), P.renova ? somaMeses(Date.now(), 1) + 3 * 864e5 : 0), u = await banco(env, '/users/' + uid), slug = u?.j.fields?.slug?.stringValue;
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

/* ---------- pagamento dos pedidos, na conta de cada loja ----------
   O dinheiro vai direto para a loja. Aqui só se cria a cobrança e se confirma, sempre perguntando para a empresa.
   A conta da loja fica no KV em conta/{uid}, cifrada com uma chave tirada de FIREBASE_SA: se ela for trocada, as lojas precisam ligar de novo. */
const IP = 'https://api.checkout.infinitepay.io', PED = /^[a-z0-9]{12,40}$/;
const raizDe = (env) => `projects/${env.PROJETO}/databases/(default)/documents`, val = (f) => f?.stringValue ?? (f?.integerValue != null ? +f.integerValue : f?.doubleValue ?? f?.booleanValue);
const cofre = async (env) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('conta|' + env.FIREBASE_SA)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function poeConta(env, uid, c) { const iv = crypto.getRandomValues(new Uint8Array(12)); await env.KV.put('conta/' + uid, b64u(iv) + '.' + b64u(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cofre(env), enc.encode(JSON.stringify(c))))); }
async function leConta(env, uid) { const v = await env.KV.get('conta/' + uid); if (!v) return null; const [iv, d] = v.split('.'); try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(iv) }, await cofre(env), deb64(d)))); } catch { return null; } }
const mpToken = async (env, x) => { const r = await fetch('https://api.mercadopago.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: env.MP_ID, client_secret: env.MP_SECRET, ...x }) }), j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new Error('mp oauth ' + r.status); return { t: 'mp', at: j.access_token, rt: j.refresh_token, ate: Date.now() + (+j.expires_in || 15552000) * 1000 }; };
async function renova(env, uid, c, folga) { if (c?.t !== 'mp' || !c.rt || c.ate - Date.now() > folga) return c; const n = await mpToken(env, { grant_type: 'refresh_token', refresh_token: c.rt }); n.rt = n.rt || c.rt; await poeConta(env, uid, n); return n; }
const ipPede = async (c, cam, corpo) => { const r = await fetch(IP + cam, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(c.key ? { 'X-Api-Key': c.key } : {}) }, body: JSON.stringify({ handle: c.tag, ...corpo }) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const leStatus = async (env, id) => { const r = await banco(env, '/status/' + id); return r?.ok ? { uid: val(r.j.fields.uid), st: val(r.j.fields.st), pago: val(r.j.fields.pago), url: val(r.j.fields.url), qr: val(r.j.fields.qr), pid: val(r.j.fields.pid) } : null; };
const lePedido = async (env, uid, id) => { const r = await banco(env, `/users/${uid}/pedidos/${id}`), f = r?.ok && r.j.fields; return f ? { total: val(f.total), pag: val(f.pag), cod: val(f.cod), nome: val(f.nome), tel: val(f.tel), slug: val(f.slug), pago: val(f.pago) } : null; };
const grava = (env, cam, campos, pre) => ({ update: { name: `${raizDe(env)}${cam}`, fields: campos }, updateMask: { fieldPaths: Object.keys(campos) }, currentDocument: pre });
// marca o pedido como pago; pagtos/{chave} impede usar o mesmo pagamento em dois pedidos
async function marca(env, uid, id, valor, como, chave) {
  const pago = { pago: { doubleValue: valor }, como: { stringValue: como } }, uso = grava(env, '/pagtos/' + chave, { uid: { stringValue: uid }, pedido: { stringValue: id }, valor: { doubleValue: valor }, em: { timestampValue: new Date().toISOString() } }, { exists: false }), st = grava(env, '/status/' + id, pago, { exists: true });
  let r = await banco(env, ':commit', { writes: [uso, grava(env, `/users/${uid}/pedidos/${id}`, pago, { exists: true }), st] }); if (r.ok) { await empurra(env, uid); return true; }
  const ja = await banco(env, '/pagtos/' + chave); if (ja?.ok) return val(ja.j.fields.pedido) === id;
  r = await banco(env, ':commit', { writes: [uso, st] }); return r.ok; // a loja já tinha encerrado o pedido
}
async function cobra(env, origem, id) {
  const s = await leStatus(env, id); if (!s) return null; if (s.pago) return { pago: true }; if (s.st !== 'novo') return { fim: true }; if (s.url || s.qr) return { url: s.url, qr: s.qr };
  const [p, c0] = await Promise.all([lePedido(env, s.uid, id), leConta(env, s.uid)]); if (!p || !c0 || !(p.total >= 1)) return { manual: true }; const c = await renova(env, s.uid, c0, 864e5), volta = `${env.SITE}/${p.slug}?p=${id}`, x = {}; let j;
  if (c.t === 'ip') {
    const r = await ipPede(c, '/links', { items: [{ quantity: 1, price: Math.round(p.total * 100), description: 'Pedido ' + p.cod }], order_nsu: id, redirect_url: volta, webhook_url: `${origem}/ip?loja=${s.uid}`, customer: { name: p.nome, ...(p.tel ? { phone_number: '+55' + p.tel } : {}) } });
    x.url = r.j.url || r.j.checkout_url || r.j.link || ''; if (!/^https:\/\/([\w-]+\.)*infinitepay\.io\//.test(x.url)) throw new Error('infinitepay link ' + r.s);
  } else {
    const base = { external_reference: `pd|${s.uid}|${id}`, notification_url: `${origem}/webhook?loja=${s.uid}&source_news=webhooks` };
    if (p.pag === 'pix') { j = await mp(env, '/v1/payments', { ...base, transaction_amount: p.total, description: 'Pedido ' + p.cod, payment_method_id: 'pix', payer: { email: `pedido-${id}@cavyapp.com.br`, first_name: p.nome.split(' ')[0] } }, `${id}-${Math.round(p.total * 100)}`, c.at); x.qr = j.point_of_interaction?.transaction_data?.qr_code || ''; x.pid = String(j.id); }
    else { j = await mp(env, '/checkout/preferences', { ...base, items: [{ id, title: 'Pedido ' + p.cod, quantity: 1, unit_price: p.total, currency_id: 'BRL' }], back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved' }, `${id}-${Math.round(p.total * 100)}`, c.at); x.url = j.init_point || ''; }
    if (!x.qr && !x.url) throw new Error('mp sem cobrança');
  }
  await banco(env, ':commit', { writes: [grava(env, '/status/' + id, Object.fromEntries(Object.entries(x).filter(([, v]) => v).map(([k, v]) => [k, { stringValue: v }])), { exists: true })] });
  return { url: x.url, qr: x.qr };
}
// nunca acredita no aviso: pergunta para a empresa se foi pago, de quem e quanto
async function confereIp(env, uid, id, tns, slug) {
  if (!PED.test(id) || !/^[\w-]{6,80}$/.test(tns) || !/^[\w-]{2,80}$/.test(slug)) return false; const [c, p] = await Promise.all([leConta(env, uid), lePedido(env, uid, id)]); if (c?.t !== 'ip' || !p) return false; if (p.pago) return true;
  const { j } = await ipPede(c, '/payment_check', { order_nsu: id, transaction_nsu: tns, slug }); if (j.success === false || j.paid !== true || !(+j.amount >= Math.round(p.total * 100)) || (j.order_nsu && j.order_nsu !== id)) return false;
  return marca(env, uid, id, +j.amount / 100, j.capture_method === 'pix' ? 'pix' : 'cartao', 'ip-' + tns);
}
async function confereMp(env, uid, pid, id) {
  const c = await leConta(env, uid); if (c?.t !== 'mp' || !/^\d+$/.test(pid)) return false; const g = await mp(env, '/v1/payments/' + pid, null, '', c.at), [app, u, ped] = String(g.external_reference).split('|');
  if (g.status !== 'approved' || g.currency_id !== 'BRL' || app !== 'pd' || u !== uid || !PED.test(ped) || (id && id !== ped)) return false; const p = await lePedido(env, uid, ped); if (!p || !(g.transaction_amount >= p.total - 0.01)) return false;
  return marca(env, uid, ped, g.transaction_amount, g.payment_method_id === 'pix' ? 'pix' : 'cartao', 'mp-' + pid);
}

/* ---------- mudar um pedido ----------
   As regras do banco não deixam ninguém mexer nos itens; só este caminho deixa, para quem é da loja, e a soma é sempre refeita aqui. */
const cent = (v) => Math.round((+v || 0) * 100 + 1e-7) / 100, txt = (v, n) => String(v ?? '').slice(0, n), preco = (v) => { const n = +v; if (!(n >= 0 && n <= 1e5)) throw new Error('preço'); return cent(n); };
export function limpaItens(l) {
  if (!Array.isArray(l) || !l.length || l.length > 60) return null;
  try { return l.map((i) => { const q = Math.round(+i?.qtd); if (!(q >= 1 && q <= 50) || !i.id || !i.nome) throw new Error('item'); return { id: txt(i.id, 40), nome: txt(i.nome, 80), qtd: q, unit: preco(i.unit), obs: txt(i.obs, 200), ops: (Array.isArray(i.ops) ? i.ops : []).slice(0, 40).map((o) => ({ g: txt(o?.g, 40), o: txt(o?.o, 40), nome: txt(o?.nome, 60), preco: preco(o?.preco || 0) })) }; }); } catch { return null; }
}
async function papelDe(env, loja, u) { if (u.uid === loja) return 'dono'; if (!u.mail || u.mail.includes('/')) return ''; const r = await banco(env, '/equipe/' + encodeURIComponent(`${loja}_${u.mail}`)); return r?.ok ? val(r.j.fields.papel) || '' : ''; }
async function edita(env, u, b) {
  if (!PED.test(b.id || '') || !/^[\w-]{6,128}$/.test(b.loja || '')) return ['Pedido não encontrado.', 400]; const itens = limpaItens(b.itens); if (!itens) return ['Confira os itens do pedido.', 400];
  const papel = await papelDe(env, b.loja, u); if (!['dono', 'total', 'loja', 'garcom'].includes(papel)) return ['Você não tem acesso a esta loja.', 403];
  const cam = `/users/${b.loja}/pedidos/${b.id}`, [r, a] = await Promise.all([banco(env, cam), banco(env, '/assin/' + b.loja)]); if (!r?.ok) return ['Este pedido já foi encerrado.', 409];
  const f = r.j.fields, g = a?.ok && a.j.fields; if (!g || val(g.bloq) || !(Date.parse(g.ate?.timestampValue || 0) > Date.now())) return ['A assinatura desta loja não está ativa.', 403];
  if (!['novo', 'preparo', 'pronto'].includes(val(f.st))) return ['Este pedido já foi encerrado.', 409]; if (papel === 'garcom' && val(f.tipo) !== 'mesa') return ['O garçom só muda pedidos de mesa.', 403];
  const taxa = cent(val(f.taxa)), sub = cent(itens.reduce((s, i) => s + i.unit * i.qtd, 0)), desc = val(f.desc) > 0 ? cent(Math.min(Math.max(0, +b.desc || 0), sub + taxa)) : 0, total = cent(sub + taxa - desc), n = (v) => ({ doubleValue: v }), j = (l) => ({ stringValue: JSON.stringify(l) });
  if (JSON.stringify(itens).length > 20000) return ['O pedido ficou grande demais.', 400]; const troco = val(f.troco);
  const muda = { itens: j(itens), sub: n(sub), desc: n(desc), total: n(total), era: n(val(f.era) ?? val(f.total)), ...(troco && !(troco > total) ? { troco: n(0) } : {}) };
  // o cliente acompanha pela página do pedido, que não mostra observações. A cobrança antiga sai, porque o valor mudou
  const st = grava(env, '/status/' + b.id, { itens: j(itens.map((i) => ({ ...i, obs: '' }))), sub: n(sub), taxa: n(taxa), desc: n(desc), total: n(total) }, { exists: true }); if (!val(f.pago)) st.updateMask.fieldPaths.push('url', 'qr', 'pid');
  const c = await banco(env, ':commit', { writes: [grava(env, cam, muda, { updateTime: r.j.updateTime }), st] }); return c.ok ? [null, 200, total] : ['O pedido mudou agora há pouco. Abra de novo e tente outra vez.', 409];
}

/* ---------- cópia de segurança ---------- */
const diaBR = (ms = Date.now()) => new Date(ms - 108e5).toISOString().slice(0, 10), GUARDA = 35 * 86400, GUARDA_V = 90 * 86400;
const consulta = (col, todos, x = {}) => ({ structuredQuery: { from: [{ collectionId: col, allDescendants: todos }], ...x } });
async function guarda(env, chave, r, ttl) { if (!r.ok) throw new Error(`${chave} ${r.status}`); await env.KV.put(chave, r.body, ttl ? { expirationTtl: ttl } : undefined); }
// a resposta do banco vai direto para o KV, sem abrir: quase não gasta processador
export async function copia(env) {
  const dia = diaBR(), erros = [], faz = async (n, f) => { try { await f(); } catch (e) { erros.push(n + ': ' + e.message); } }; let ids = [];
  await faz('contas', async () => { const r = await pede(env, ':runQuery', consulta('users', false, { select: { fields: [{ fieldPath: '__name__' }] } })); if (!r.ok) throw new Error(r.status); ids = (await r.json()).map((x) => x.document?.name.split('/').pop()).filter(Boolean); });
  for (const [c, todos] of [['users', false], ['assin', false], ['lojas', false], ['equipe', false], ['pagamentos', false], ['dados', true], ['pedidos', true]]) await faz(c, async () => guarda(env, `b/${dia}/${c}`, await pede(env, ':runQuery', consulta(c, todos)), GUARDA));
  // vendas encerradas: um arquivo por dia, por 90 dias. As vendas continuam no banco; isto é só a cópia
  const raiz = `projects/${env.PROJETO}/databases/(default)/documents`;
  if (ids.length) for (const v of [1, 2]) { const d = diaBR(Date.now() - v * 864e5); await faz('vendas ' + d, async () => guarda(env, 'b/vendas/' + d, await pede(env, ':batchGet', { documents: ids.map((u) => `${raiz}/users/${u}/hist/${d}`) }), GUARDA_V)); }
  // cópias antigas que ainda não tinham prazo ganham um, algumas por noite
  await faz('prazo', async () => { for (const p of ['b/vendas/', 'b/fotos/']) for (const k of (await env.KV.list({ prefix: p })).keys.filter((x) => !x.expiration).slice(0, 10)) { const v = await env.KV.get(k.name, 'arrayBuffer'); if (v) await env.KV.put(k.name, v, { expirationTtl: p === 'b/fotos/' ? GUARDA : GUARDA_V }); } });
  // fotos: cada conta uma vez por semana, com as duas últimas versões
  const sem = Math.floor(Date.now() / 864e5), vez = ids.filter((_, i) => i % 7 === sem % 7).slice(0, 25);
  for (const u of vez) await faz('fotos', async () => guarda(env, `b/fotos/${u}/${Math.floor(sem / 7) % 2}`, await pede(env, `/fotos/${u}:runQuery`, consulta('p', false)), GUARDA));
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
  async scheduled(ev, env, ctx) { ctx.waitUntil((async () => { if (env.MP_TOKEN && env.FIREBASE_SA) await procura(env, 'range=date_approved&begin_date=NOW-3DAYS&end_date=NOW').catch((e) => console.error(e.message)); if (env.FIREBASE_SA) await copia(env);
    // autorizações do Mercado Pago vencem em 180 dias: renova com 30 de folga
    if (env.MP_ID && env.MP_SECRET && env.FIREBASE_SA) for (const k of (await env.KV.list({ prefix: 'conta/' })).keys.slice(0, 200)) { const u = k.name.slice(6); try { await renova(env, u, await leConta(env, u), 30 * 864e5); } catch (e) { console.error('renovar', u, e.message); } } })()); },
  async fetch(req, env) {
    const url = new URL(req.url), cors = { 'Access-Control-Allow-Origin': env.SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' }, resp = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors }); if (req.method === 'GET' && url.pathname === '/loja/volta') { // o Mercado Pago devolve a loja para cá depois que ela autoriza
      const vai = (r) => Response.redirect(`${env.SITE}/?mp=${r}#c-pix`, 302), st = url.searchParams.get('state') || '', code = url.searchParams.get('code'); if (!/^[\w-]{20,60}$/.test(st) || !code) return vai('erro');
      try { const uid = await env.KV.get('ida/' + st); if (!uid) return vai('erro'); await env.KV.delete('ida/' + st); await poeConta(env, uid, await mpToken(env, { grant_type: 'authorization_code', code, redirect_uri: url.origin + '/loja/volta' })); return vai('ok'); } catch (e) { console.error(e.message); return vai('erro'); }
    }
    // a resposta do banco passa direto, sem abrir. Só serve o que já é público pelas regras
    const pub = req.method === 'GET' && (/^\/c\/([a-z0-9][a-z0-9-]{1,28}[a-z0-9])$/.exec(url.pathname) || /^\/f\/([\w-]{6,128}\/\d{1,3})$/.exec(url.pathname));
    if (pub) {
      const ft = url.pathname[1] === 'f', v = (url.searchParams.get('v') || '0').replace(/\D/g, '').slice(0, 16), r = await fetch(`https://firestore.googleapis.com/v1/projects/${env.PROJETO}/databases/(default)/documents/${ft ? 'fotos/' + pub[1].replace('/', '/p/') : 'lojas/' + pub[1]}?fields=fields&prettyPrint=false${ft ? '&quotaUser=v' + v : ''}`, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': ft ? 2592000 : 60, 404: 10, '500-599': 0 } } });
      return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': env.SITE, Vary: 'Origin', 'Access-Control-Expose-Headers': 'X-Copia', 'X-Copia': r.headers.get('cf-cache-status') || '', 'Cache-Control': !r.ok ? 'no-store' : ft ? 'public, max-age=31536000, immutable' : 'public, max-age=30' } });
    }
    if (req.method !== 'POST') return resp({ ok: true, v: 25, pagamento: !!(env.MP_TOKEN && env.FIREBASE_SA), copia: !!env.FIREBASE_SA, mploja: !!(env.MP_ID && env.MP_SECRET && env.FIREBASE_SA) });
    const corpo = async () => { const b = await req.json().catch(() => ({})); return [b, await quemE(b.idToken, env.PROJETO).catch(() => null)]; };
    try {
      if (url.pathname === '/checkout') {
        const b = await req.json().catch(() => ({})), u = await quemE(b.idToken, env.PROJETO).catch(() => null), P = Object.hasOwn(PLANOS, b.plano) && PLANOS[b.plano]; if (!u) return resp({ erro: 'login' }, 401); if (!P || P.saiu) return resp({ erro: 'plano' }, 400);
        const ref = `pf|${u.uid}|${b.plano}`, volta = env.SITE + '/#conta';
        if (P.renova) return resp({ url: (await mp(env, '/preapproval', { reason: P.n, external_reference: ref, payer_email: u.email, back_url: volta, status: 'pending', auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: P.v, currency_id: 'BRL' } }, crypto.randomUUID())).init_point });
        const link = async (tira, meios) => (await mp(env, '/checkout/preferences', { items: [{ id: b.plano, title: P.n, quantity: 1, unit_price: P.v, currency_id: 'BRL' }], payer: { email: u.email }, payment_methods: { installments: P.vezes, excluded_payment_types: [...tira, ...(P.sem || [])].map((id) => ({ id })), excluded_payment_methods: meios.map((id) => ({ id })) }, external_reference: ref, notification_url: url.origin + '/webhook?source_news=webhooks', back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved', statement_descriptor: 'PEDIDOFACIL' }, crypto.randomUUID())).init_point;
        // se o Mercado Pago não aceitar a exclusão do crédito dele, a venda não pode parar: tenta de novo sem ela
        return resp({ url: await link(['digital_currency'], ['consumer_credits']).catch((e) => { console.error('crédito não excluído', e.message); return link([], []); }) });
      }
      if (url.pathname === '/conferir') { const [, u] = await corpo(); if (!u) return resp({ erro: 'login' }, 401); for (const p in PLANOS) await procura(env, 'external_reference=' + encodeURIComponent(`pf|${u.uid}|${p}`)); return resp({ ok: true }); }
      // parte do serviço ao excluir a conta: aparelhos avisados, ligação com a empresa de pagamento e cópias das fotos
      if (url.pathname === '/excluir') { const [b, u] = await corpo(); if (!u) return resp({ erro: 'login' }, 401); if (b.confirma !== 'APAGAR') return resp({ erro: 'confirmação' }, 400); await Promise.all(['p/' + u.uid, 'conta/' + u.uid, ...(await env.KV.list({ prefix: `b/fotos/${u.uid}/` })).keys.map((k) => k.name)].map((k) => env.KV.delete(k))); return resp({ ok: true }); }
      if (url.pathname === '/editar') { const [b, u] = await corpo(); if (!u) return resp({ erro: 'login' }, 401); if (!env.FIREBASE_SA) return resp({ erro: 'O serviço ainda não foi ligado.' }, 400); const [erro, s, total] = await edita(env, u, b); return erro ? resp({ erro }, s) : resp({ ok: true, total }); }
      if (url.pathname.startsWith('/loja/')) {
        const [b, u] = await corpo(), a = url.pathname.slice(6); if (!u) return resp({ erro: 'login' }, 401); if (!env.FIREBASE_SA) return resp({ erro: 'O serviço ainda não foi ligado.' }, 400);
        if (a === 'estado') { const c = await leConta(env, u.uid); return resp({ t: c?.t || '', tag: c?.tag || '' }); }
        if (a === 'desligar') { await env.KV.delete('conta/' + u.uid); return resp({ ok: true }); }
        if (a === 'mp') { if (!env.MP_ID || !env.MP_SECRET) return resp({ erro: 'O Mercado Pago ainda não foi ligado.' }, 400); const st = b64u(crypto.getRandomValues(new Uint8Array(24))); await env.KV.put('ida/' + st, u.uid, { expirationTtl: 900 }); return resp({ url: 'https://auth.mercadopago.com.br/authorization?' + new URLSearchParams({ client_id: env.MP_ID, response_type: 'code', platform_id: 'mp', state: st, redirect_uri: url.origin + '/loja/volta' }) }); }
        if (a === 'ip') {
          const c = { t: 'ip', tag: String(b.tag || '').trim().replace(/^[$@]/, '').toLowerCase(), key: String(b.key || '').trim() }; if (!/^[a-z0-9._-]{2,40}$/.test(c.tag)) return resp({ erro: 'Confira o nome de usuário. Ele aparece no app da InfinitePay, depois do $.' }, 400); if (c.key && !/^[\w-]{10,200}$/.test(c.key)) return resp({ erro: 'Essa chave não parece certa. Ela começa com inchk_' }, 400);
          const r = await ipPede(c, '/payment_check', { order_nsu: 'teste', transaction_nsu: '00000000-0000-0000-0000-000000000000', slug: 'teste' }); // só para saber se a empresa aceita a consulta desta conta
          if (r.s === 401 || r.s === 403) return resp({ erro: c.key ? 'A InfinitePay não aceitou essa chave para esse usuário. Confira os dois.' : 'Falta a chave. No app da InfinitePay: Vendas, Checkout, Configurações, criar API Key.' }, 400); if (r.s >= 500) return resp({ erro: 'A InfinitePay não respondeu agora. Tente em instantes.' }, 502);
          await poeConta(env, u.uid, c); return resp({ ok: true, tag: c.tag });
        }
        return resp({ erro: 'ação' }, 400);
      }
      if (url.pathname === '/pagar' || url.pathname === '/pago') {
        const b = await req.json().catch(() => ({})); if (!PED.test(b.id || '')) return resp({ erro: 'pedido' }, 400);
        if (url.pathname === '/pagar') { const r = await cobra(env, url.origin, b.id); return r ? resp(r) : resp({ erro: 'pedido' }, 404); }
        const s = await leStatus(env, b.id); if (!s) return resp({ erro: 'pedido' }, 404); if (s.pago) return resp({ pago: true });
        return resp({ pago: b.tns ? await confereIp(env, s.uid, b.id, String(b.tns), String(b.slug)) : b.pid || s.pid ? await confereMp(env, s.uid, String(b.pid || s.pid), b.id) : false });
      }
      if (url.pathname === '/ip') { const b = await req.json().catch(() => ({})), uid = url.searchParams.get('loja') || ''; if (/^[\w-]{6,128}$/.test(uid) && b.order_nsu) await confereIp(env, uid, String(b.order_nsu), String(b.transaction_nsu || ''), String(b.invoice_slug || b.slug || '')); return resp({ ok: true }); }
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
        const tipo = url.searchParams.get('type') || url.searchParams.get('topic'), id = url.searchParams.get('data.id'); if (!/^\w+$/.test(id || '')) return resp({ ok: true }); const loja = url.searchParams.get('loja'); if (loja) { if (tipo === 'payment' && /^[\w-]{6,128}$/.test(loja)) await confereMp(env, loja, id); return resp({ ok: true }); }
        if (tipo === 'payment') { const p = await mp(env, '/v1/payments/' + id); if (p.status === 'approved' && p.currency_id === 'BRL') await credita(env, String(p.id), p.external_reference, p.transaction_amount); }
        if (tipo === 'subscription_authorized_payment') { const a = await mp(env, '/authorized_payments/' + id); if (a.payment?.status === 'approved') { const s = await mp(env, '/preapproval/' + a.preapproval_id); await credita(env, String(a.payment.id), s.external_reference, a.transaction_amount); } }
        return resp({ ok: true });
      }
      return resp({ erro: 'não existe' }, 404);
    } catch (e) { console.error(e.message); return resp({ erro: 'tente de novo' }, 500); } // com 500 o Mercado Pago avisa de novo mais tarde
  }
};
