/* Uma porta só para os dados. Com o Firebase preenchido usa a nuvem; sem ele, guarda neste navegador (demonstração).

   Como o banco poupa leituras (o plano grátis dá 50 mil por dia):
   - cada cadastro (insumos, itens...) é UM documento com tudo dentro, e não um documento por linha;
   - o painel só escuta os pedidos em aberto; ao terminar, o pedido vai para o documento daquele dia (hist/AAAA-MM-DD);
   - dias passados não mudam, então são lidos uma vez e depois saem da memória do aparelho;
   - as fotos vão em pacotes de até ~600 KB, guardados no aparelho e relidos só quando mudam. */
import { FIREBASE, ADMIN_EMAIL, TESTE_DIAS, SERVICO_URL } from './config.js';
import { clone, ymd, diaMais } from './util.js';

export const DEMO = !FIREBASE.apiKey;
export const COLS = ['insumos', 'receitas', 'itens', 'banners', 'cupons', 'perdas'];
export const ACABOU = ['fim', 'cancelado'];
const DIA = 864e5, dataDe = (c, o) => c === 'perdas' ? 'perdas-' + o.d.slice(0, 4) : c;
const anos = () => { const h = ymd(); return +h.slice(5, 7) <= 3 ? [h.slice(0, 4), String(+h.slice(0, 4) - 1)] : [h.slice(0, 4)]; };

function demo() {
  const K = 'pf:', ouv = new Set(), ch = 'BroadcastChannel' in window ? new BroadcastChannel('pf') : null;
  const ler = (k) => { try { return JSON.parse(localStorage.getItem(K + k)); } catch { return null; } };
  const avisa = (k) => ouv.forEach((o) => o.k === k && o.f());
  const por = (k, v) => { try { v == null ? localStorage.removeItem(K + k) : localStorage.setItem(K + k, JSON.stringify(v)); } catch { throw new Error('A memória da demonstração encheu. Remova algumas fotos.'); } avisa(k); ch?.postMessage(k); };
  if (ch) ch.onmessage = (e) => avisa(e.data);
  const ouvir = (k, f, vazio) => { const o = { k, f: () => f(ler(k) ?? vazio) }; ouv.add(o); queueMicrotask(o.f); return () => ouv.delete(o); };
  const eu = { uid: 'demo', email: 'demonstração', nome: '' }, chaves = () => Object.keys(localStorage).filter((k) => k.startsWith(K));
  let cbU, emp = false;
  return {
    usuario(cb) { cbU = cb; queueMicrotask(() => cb(ler('dentro') ? eu : null)); },
    async entrar() { por('dentro', 1); cbU(eu); }, async sair() { por('dentro', null); cbU(null); }, async token() { return ''; },
    async assinatura() { if (ler('convite') && !emp) return null; return { plano: 'demo', ate: Date.now() + 365 * DIA, bloq: false }; }, async iniciarTeste() {}, async contas() { return []; }, async mudarConta() {},
    perfil: (f) => ouvir('perfil', f, null),
    async salvarPerfil(cfg) { por('perfil', { ...(ler('perfil') || {}), cfg }); },
    lista: (c, f) => ouvir('c:' + c, (o) => f(Object.values(o)), {}),
    async por(c, l) { const o = ler('c:' + c) || {}; [].concat(l).forEach((x) => { o[x.id] = clone(x); }); por('c:' + c, o); },
    async tirar(c, x) { const o = ler('c:' + c) || {}; delete o[x.id]; por('c:' + c, o); },
    async slugLivre() { return true; },
    async trocarSlug(novo, velho, loja) { if (velho && velho !== novo) por('loja:' + velho, null); por('perfil', { ...(ler('perfil') || {}), slug: novo }); por('loja:' + novo, loja); },
    async publicar(s, l) { por('loja:' + s, l); }, async loja(s) { return ler('loja:' + s); },
    async pacote(u, n) { return ler('pac:' + n)?.m || {}; },
    async porFoto(n, id, d, v) { const p = ler('pac:' + n) || { m: {} }; if (d) p.m[id] = d; else delete p.m[id]; p.v = v; por('pac:' + n, p); },
    async pedir(l, p) { por('c:pedidos', { ...(ler('c:pedidos') || {}), [p.id]: { ...p, criado: Date.now() } }); por('st:' + p.id, { st: 'novo', cod: p.cod }); },
    abertos: (f, soMesa) => ouvir('c:pedidos', (o) => f(Object.values(o).filter((p) => !soMesa || p.tipo === 'mesa')), {}),
    doDia: (d, f) => ouvir('hist:' + d, (o) => f(Object.values(o)), {}),
    async historico(de) { return chaves().filter((k) => k.startsWith(K + 'hist:') && k.slice(-10) >= de && k.slice(-10) < ymd()).flatMap((k) => Object.values(ler(k.slice(K.length)) || {})); },
    async mudarPedido(p, m) { const o = ler('c:pedidos') || {}, n = { ...p, ...m }; if (ACABOU.includes(m.st)) { por('hist:' + ymd(), { ...(ler('hist:' + ymd()) || {}), [p.id]: n }); delete o[p.id]; } else o[p.id] = n; por('c:pedidos', o); if (m.st) por('st:' + p.id, { ...(ler('st:' + p.id) || {}), st: m.st }); },
    async editar(p, x) { const o = ler('c:pedidos') || {}; if (!o[p.id]) throw new Error('Este pedido já foi encerrado.'); o[p.id] = { ...o[p.id], ...x }; por('c:pedidos', o); por('st:' + p.id, { ...(ler('st:' + p.id) || {}), itens: JSON.stringify(x.itens.map((l) => ({ ...l, obs: '' }))), sub: x.sub, taxa: p.taxa, desc: x.desc, total: x.total }); },
    trabalha(u) { emp = !!u; }, async convites() { return ler('convite') || []; }, async equipe() { return Object.values(ler('c:equipe') || {}); }, async poeEquipe(o) { por('c:equipe', { ...(ler('c:equipe') || {}), [o.email]: { ...o, uid: 'demo' } }); }, async tiraEquipe(o) { const e = ler('c:equipe') || {}; delete e[o.email]; por('c:equipe', e); },
    async marcaHist(p, m) { const k = 'hist:' + ymd(new Date(p.em_fim || p.criado)), h = ler(k) || {}; if (h[p.id]) { h[p.id] = { ...h[p.id], ...m }; por(k, h); } },
    status: (id, f) => ouvir('st:' + id, f, null),
    async avaliar(uid, id, a) { por('st:' + id, { ...(ler('st:' + id) || {}), av: true }); por('c:avin', { ...(ler('c:avin') || {}), [id]: { ...a, id, em: Date.now() } }); },
    async colheAvals() { const n = Object.values(ler('c:avin') || {}); if (n.length) { por('c:avals', { ...(ler('c:avals') || {}), ...Object.fromEntries(n.map((a) => [a.id, a])) }); por('c:avin', null); } return n; },
    async avals() { return Object.values(ler('c:avals') || {}); },
    async apagarTudo() { chaves().forEach((k) => localStorage.removeItem(k)); }
  };
}

async function nuvem(painel) {
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  // quem só vai comprar não baixa a parte de login
  const [A, F, U] = await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-firestore.js'), painel ? import(V + 'firebase-auth.js') : null]);
  // a loja tem a própria memória: se dividisse com o painel, uma aba sem login passaria a responder por ele e o banco negaria tudo
  let patrao = ''; // uid da loja, quando quem entrou é da equipe
  const app = painel ? A.initializeApp(FIREBASE) : A.initializeApp(FIREBASE, 'loja'), auth = U?.getAuth(app); let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); } catch { db = F.getFirestore(app); }
  const d = (...p) => F.doc(db, ...p), eu = () => auth.currentUser.uid, dono = () => patrao || eu(), ms = (t) => t?.toMillis ? t.toMillis() : +t || Date.now(), CP = (...p) => new F.FieldPath(...p);
  const erroPad = (e) => console.error(e), ped = (x) => { const o = x.data({ serverTimestamps: 'estimate' }); let it = o.itens; try { if (typeof it === 'string') it = JSON.parse(it); } catch { it = []; }
    it = (Array.isArray(it) ? it : []).slice(0, 60).map((l) => ({ id: String(l?.id || ''), nome: String(l?.nome || '').slice(0, 80), qtd: Math.max(1, Math.round(+l?.qtd || 1)), unit: +l?.unit || 0, obs: String(l?.obs || '').slice(0, 200), ops: (Array.isArray(l?.ops) ? l.ops : []).slice(0, 40).map((z) => ({ g: String(z?.g || ''), o: String(z?.o || ''), nome: String(z?.nome || '').slice(0, 60), preco: +z?.preco || 0 })) }));
    return { ...o, itens: it, id: x.id, criado: ms(o.criado) }; };
  const mem = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem memória no navegador */ } return null; };
  // Um cadastro que ainda não existe chega primeiro como "vazio" da memória, e o Firestore não avisa quando o servidor confirma.
  // Por isso escuta também os metadados e só repassa quando o conteúdo muda. Com `conhece`, aceita o vazio que o aparelho já tinha confirmado antes.
  const ouve = (ref, f, erro, conhece) => {
    let ok = false, ult, espera, solto = false;
    const dar = (s) => { const v = s.exists() ? s.data() : null, j = JSON.stringify(v); if (solto || (ok && j === ult)) return; ok = true; ult = j; clearTimeout(espera); f(v); };
    const un = F.onSnapshot(ref, { includeMetadataChanges: true }, (s) => {
      if (s.exists() || !s.metadata.fromCache) return dar(s);
      if (ok || espera) return;
      espera = setTimeout(() => F.getDocFromServer(ref).then((x) => { if (!ok) dar(x); }).catch(() => {}), 2500);
      if (conhece) F.getDocFromCache(ref).then((x) => { if (!ok) dar(x); }).catch(() => {});
    }, erro);
    return () => { solto = true; clearTimeout(espera); un(); };
  };
  return {
    usuario(cb) { U.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: (u.email || '').toLowerCase(), nome: u.displayName || '', admin: u.emailVerified && (u.email || '').toLowerCase() === ADMIN_EMAIL } : null)); },
    entrar: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()), sair: () => U.signOut(auth), token: () => auth.currentUser.getIdToken(),
    async assinatura() { const s = await F.getDoc(d('assin', dono())); return s.exists() ? { ...s.data(), ate: ms(s.data().ate) } : null; },
    async iniciarTeste(u) { const dias = u.admin ? 3650 : TESTE_DIAS; await F.setDoc(d('assin', eu()), { email: auth.currentUser.email, nome: u.nome.slice(0, 100), plano: u.admin ? 'pago' : 'trial', bloq: false, criado: F.serverTimestamp(), ate: F.Timestamp.fromMillis(Date.now() + dias * DIA - 6e5) }); },
    async contas() { const q = await F.getDocs(F.collection(db, 'assin')); return q.docs.map((x) => ({ id: x.id, ...x.data(), ate: ms(x.data().ate) })); },
    async mudarConta(id, m) {
      const o = { ...m }; if (o.ate) o.ate = F.Timestamp.fromMillis(o.ate); await F.updateDoc(d('assin', id), o);
      if ('bloq' in m) { const q = await F.getDocs(F.query(F.collection(db, 'lojas'), F.where('uid', '==', id), F.limit(3))); for (const x of q.docs) await F.updateDoc(x.ref, { on: !m.bloq }); }
    },
    perfil: (f, erro) => ouve(d('users', dono()), f, erro || erroPad),
    async salvarPerfil(cfg) { await F.setDoc(d('users', dono()), { cfg: clone(cfg) }, { mergeFields: ['cfg'] }); },
    lista(c, f) {
      const ids = c === 'perdas' ? anos().map((a) => 'perdas-' + a) : [c], v = {};
      const un = ids.map((k) => ouve(d('users', dono(), 'dados', k), (o) => { v[k] = Object.values(o?.m || {}); if (ids.every((x) => v[x])) f(ids.flatMap((x) => v[x])); }, erroPad, true));
      return () => un.forEach((x) => x());
    },
    async por(c, l) { l = [].concat(l); if (!l.length) return; await F.setDoc(d('users', dono(), 'dados', dataDe(c, l[0])), { m: Object.fromEntries(l.map((x) => [x.id, clone(x)])) }, { mergeFields: l.map((x) => CP('m', x.id)) }); },
    tirar: (c, x) => F.updateDoc(d('users', dono(), 'dados', dataDe(c, x)), CP('m', x.id), F.deleteField()),
    async slugLivre(s) { const x = await F.getDoc(d('lojas', s)); return !x.exists() || x.data().uid === dono(); },
    async trocarSlug(novo, velho, loja) { const b = F.writeBatch(db); b.set(d('users', dono()), { slug: novo }, { merge: true }); b.set(d('lojas', novo), clone(loja)); if (velho && velho !== novo) b.delete(d('lojas', velho)); await b.commit(); },
    publicar: (s, l) => F.setDoc(d('lojas', s), clone(l)),
    async loja(s, folga = 9e4) { // abrir de novo em seguida não gasta outra leitura
      const k = 'pf-l:' + s, g = mem(k); if (g && Date.now() - g.t < folga) return g.l;
      const x = await F.getDoc(d('lojas', s)), l = x.exists() ? x.data() : null; mem(k, { t: Date.now(), l }); return l;
    },
    async pacote(u, n, v) { const r = d('fotos', u, 'p', String(n)); try { const c = await F.getDocFromCache(r); if (c.exists() && c.data().v >= v) return c.data().m; } catch { /* ainda não está no aparelho */ } const x = await F.getDoc(r); return x.data()?.m || {}; },
    porFoto: (n, id, dt, v) => F.setDoc(d('fotos', dono(), 'p', String(n)), { v, m: { [id]: dt || F.deleteField() } }, { mergeFields: ['v', CP('m', id)] }),
    async pedir(l, p) { const b = F.writeBatch(db); b.set(d('users', l.uid, 'pedidos', p.id), { ...clone(p), itens: JSON.stringify(p.itens), criado: F.serverTimestamp() }); b.set(d('status', p.id), { uid: l.uid, st: 'novo', cod: p.cod }); await b.commit(); },
    abertos: (f, soMesa) => F.onSnapshot(soMesa ? F.query(F.collection(db, 'users', dono(), 'pedidos'), F.where('tipo', '==', 'mesa')) : F.collection(db, 'users', dono(), 'pedidos'), (s) => f(s.docs.map(ped)), erroPad),
    doDia: (dia, f) => F.onSnapshot(d('users', dono(), 'hist', dia), (s) => f(Object.values(s.data()?.m || {})), erroPad),
    async historico(de) {
      const col = F.collection(db, 'users', dono(), 'hist'), k = 'pf-h:' + dono(), fim = ymd(diaMais(-1)), g = mem(k), faixa = (a, b) => F.query(col, F.where(F.documentId(), '>=', a), F.where(F.documentId(), '<=', b)), tira = (q) => q.docs.flatMap((x) => Object.values(x.data().m || {}));
      if (de > fim) return [];
      if (g && g.de <= de) try {
        const c = await F.getDocsFromCache(faixa(g.de, g.ate)); // só confia na memória se nada foi apagado dela
        if (c.size === g.n) { let novo = []; if (g.ate < fim) { const q = await F.getDocsFromServer(faixa(ymd(diaMais(1, new Date(g.ate + 'T12:00'))), fim)); novo = q.docs; mem(k, { de: g.de, ate: fim, n: g.n + q.size }); } return tira({ docs: [...c.docs, ...novo].filter((x) => x.id >= de) }); }
      } catch { /* segue para o servidor */ }
      const q = await F.getDocsFromServer(faixa(de, fim)); mem(k, { de, ate: fim, n: q.size }); return tira(q);
    },
    async mudarPedido(p, m) {
      const b = F.writeBatch(db), r = d('users', dono(), 'pedidos', p.id), n = clone({ ...p, ...m });
      if (ACABOU.includes(m.st)) { b.set(d('users', dono(), 'hist', ymd()), { m: { [p.id]: n } }, { mergeFields: [CP('m', p.id)] }); b.delete(r); } else b.update(r, clone(m));
      if (m.st) b.update(d('status', p.id), { st: m.st }); await b.commit();
    },
    // a avaliação cai numa caixa de entrada; o painel junta tudo num documento por ano, para custar uma leitura só
    async avaliar(uid, id, a) { const b = F.writeBatch(db); b.set(d('users', uid, 'avals', id), { ...a, em: F.serverTimestamp() }); b.update(d('status', id), { av: true }); await b.commit(); },
    async colheAvals() {
      const q = await F.getDocs(F.query(F.collection(db, 'users', dono(), 'avals'), F.limit(150))); if (q.empty) return []; const l = q.docs.map((x) => ({ ...x.data(), id: x.id, em: ms(x.data().em) })), b = F.writeBatch(db), an = {};
      l.forEach((a) => { const y = ymd(new Date(a.em)).slice(0, 4); (an[y] = an[y] || []).push(a); }); for (const y in an) b.set(d('users', dono(), 'dados', 'avals-' + y), { m: Object.fromEntries(an[y].map((a) => [a.id, clone(a)])) }, { mergeFields: an[y].map((a) => CP('m', a.id)) }); q.docs.forEach((x) => b.delete(x.ref)); await b.commit(); return l;
    },
    async avals() { const y = +ymd().slice(0, 4), r = await Promise.all([y, y - 1].map((a) => F.getDoc(d('users', dono(), 'dados', 'avals-' + a)))); return r.flatMap((s) => Object.values(s.data()?.m || {})); },
    trabalha(uid) { patrao = uid || ''; },
    async convites() { const e = (auth.currentUser.email || '').toLowerCase(); if (!auth.currentUser.emailVerified) return []; const q = await F.getDocs(F.query(F.collection(db, 'equipe'), F.where('email', '==', e), F.limit(5))); return q.docs.map((x) => x.data()); },
    async equipe() { const q = await F.getDocs(F.query(F.collection(db, 'equipe'), F.where('uid', '==', eu()), F.limit(50))); return q.docs.map((x) => x.data()); },
    poeEquipe: (o) => F.setDoc(d('equipe', eu() + '_' + o.email), { ...o, uid: eu() }), tiraEquipe: (o) => F.deleteDoc(d('equipe', o.uid + '_' + o.email)),
    marcaHist: (p, m) => F.setDoc(d('users', dono(), 'hist', ymd(new Date(p.em_fim || p.criado))), { m: { [p.id]: m } }, { mergeFields: Object.keys(m).map((k) => CP('m', p.id, k)) }),
    status: (id, f) => F.onSnapshot(d('status', id), (s) => f(s.exists() ? s.data() : null), erroPad),
    async apagarTudo(slug) {
      for (const c of ['dados', 'hist', 'pedidos', 'avals']) { const q = await F.getDocs(F.collection(db, 'users', dono(), c)); for (const x of q.docs) await F.deleteDoc(x.ref); }
      const f = await F.getDocs(F.collection(db, 'fotos', dono(), 'p')); for (const x of f.docs) await F.deleteDoc(x.ref);
      const eq = await F.getDocs(F.query(F.collection(db, 'equipe'), F.where('uid', '==', eu()))); for (const x of eq.docs) await F.deleteDoc(x.ref);
      if (slug) await F.deleteDoc(d('lojas', slug)); await F.deleteDoc(d('users', dono())); localStorage.removeItem('pf-h:' + dono());
    }
  };
}
/* A loja do cliente vem de uma cópia pública no Cloudflare: abre sem esperar o Firebase e quase não gasta leitura.
   O Firebase carrega depois, para enviar e acompanhar o pedido. Se a cópia falhar, lê direto do banco. */
export const abreCampo = (v) => { if (!v) return null; if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, abreCampo(x)])); if ('arrayValue' in v) return (v.arrayValue.values || []).map(abreCampo); if ('integerValue' in v) return +v.integerValue; if ('timestampValue' in v) return Date.parse(v.timestampValue); return Object.values(v)[0]; };
function publico() {
  let p; const banco = () => p || (p = nuvem(false).catch((e) => { p = null; throw e; })), pega = async (cam) => { const r = await fetch(SERVICO_URL + cam, { signal: AbortSignal.timeout(5000) }); if (r.status === 404) return null; if (!r.ok) throw new Error('copia ' + r.status); return abreCampo({ mapValue: { fields: (await r.json()).fields } }); };
  setTimeout(() => banco().catch(() => {}), 2500);
  return {
    loja: (s, f) => pega('/c/' + s).catch(() => banco().then((b) => b.loja(s, f))),
    pacote: (u, n, v) => pega(`/f/${u}/${n}?v=${v}`).then((d) => { if (!d) throw new Error('sem pacote'); return d.m || {}; }).catch(() => banco().then((b) => b.pacote(u, n, v))),
    pedir: (l, x) => banco().then((b) => b.pedir(l, x)), avaliar: (...a) => banco().then((b) => b.avaliar(...a)),
    status(id, f) { let un, solto = false; banco().then((b) => { if (!solto) un = b.status(id, f); }).catch((e) => console.error(e)); return () => { solto = true; un?.(); }; }
  };
}
export const abrirDados = async (painel) => DEMO ? demo() : painel || !SERVICO_URL ? nuvem(painel) : publico();
