/* A loja que o cliente abre pelo link. */
import { $, $$, esc, id, cent, brl, dig, wa, imgOk, tema, ic, icWa, marca, aviso, copiar, norm, clone, hash, dm, acesso, acessoForm, acessoClique, focaAcesso, modal } from './util.js';
import { aberta, falta, unitario, totais, pixCopia, horasDoDia, diasEncomenda } from './calculo.js';
import qrcode from './qr.js';

let B, L, slug, PREVIA = false, F = {}, sac = [], busca = '', D = null, passo = '', ped = null, st = null, gir = 0;
const K = () => 'pfl:' + slug, guarda = (k, v) => { try { localStorage.setItem(K() + k, JSON.stringify(v)); } catch { /* navegador sem memória */ } }, pega = (k) => { try { return JSON.parse(localStorage.getItem(K() + k)); } catch { return null; } };
const app = () => $('#app');
export const qrSvg = (t, tam = 4) => { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: tam, margin: tam * 3, scalable: true }); };

export async function abrir(banco, s, pid) {
  B = banco; slug = s;
  L = await B.loja(slug, pid ? 36e5 : undefined);
  if (!L || L.on === false || (L.ate && L.ate < Date.now())) { app().innerHTML = `<div class="centro">${marca(64)}<h1>Loja não encontrada</h1><p class="sub">${L ? 'Esta loja está fora do ar no momento.' : 'Confira se o link está certo ou fale com quem enviou.'}</p></div>`; return; }
  document.title = L.nome || 'Pedido Fácil';
  tema(L, true); sac = (pega(':sac') || []).filter((l) => L.itens.some((i) => i.id === l.id && i.on !== false));
  sac.forEach((l) => { const it = L.itens.find((i) => i.id === l.id); l.ops = l.ops.map((o) => { const n = it.grupos?.find((g) => g.id === o.g)?.ops.find((x) => x.id === o.o && x.on !== false); return n ? { ...o, nome: n.nome, preco: +n.preco || 0 } : null; }).filter(Boolean); l.nome = it.nome; l.unit = unitario(it, l.ops); });
  sac = sac.filter((l) => !falta(L.itens.find((i) => i.id === l.id), l.ops.reduce((a, o) => ((a[o.g] = a[o.g] || []).push(o.o), a), {})));
  eventos();
  if (pid && /^[a-z0-9]{10,40}$/.test(pid)) { ped = pega(':p:' + pid) || { id: pid }; acompanha(); } else desenha();
  setInterval(() => { if (!ped && !passo && $('#gaveta').hidden) { const h = $('#hora'); if (h) h.outerHTML = situacao(); } }, 6e4);
}
export function previa() {
  PREVIA = true; slug = 'previa'; document.body.classList.add('previa');
  addEventListener('message', (e) => { if (e.origin !== location.origin || e.data?.tipo !== 'pf-previa') return; L = e.data.loja; F = e.data.fotos || {}; tema(L, true, document.documentElement, true); const y = scrollY; desenha(); scrollTo(0, y); });
  eventos(); parent.postMessage({ tipo: 'pf-pronta' }, location.origin);
}

const situacao = () => { const a = aberta(L); return `<span id="hora" class="selo ${a.on ? 'ok' : 'av'}">${a.on ? 'Aberta' : 'Fechada'}</span>`; };
const logo = (t) => imgOk(L.logo) ? `<img class="logo" style="width:${t}px;height:${t}px" src="${imgOk(L.logo)}" alt="">` : `<span class="logo ini" style="width:${t}px;height:${t}px;font-size:${t * 0.5}px" aria-hidden="true">${esc((L.nome || 'P').trim()[0].toUpperCase())}</span>`;
const foto = (o, cls = '') => o.foto ? `<span class="foto ${cls}" data-foto="${esc(o.id)}">${F[o.id] ? `<img src="${imgOk(F[o.id])}" alt="">` : ''}</span>` : '';
const olho = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { olho.unobserve(e.target); puxa(e.target); } }), { rootMargin: '300px' }) : null;
async function puxa(el) { const i = el.dataset.foto; if (!F[i] && !PREVIA) { try { await pacote(L.fp?.[i]); } catch { return; } } if (F[i]) $$(`[data-foto="${CSS.escape(i)}"]`).forEach((x) => { if (!x.firstChild) x.innerHTML = `<img src="${F[i]}" alt="">`; }); }
const pac = {}; // cada pacote é lido uma vez só, mesmo com várias fotos na tela
const pacote = (n) => n == null ? 0 : pac[n] = pac[n] || B.pacote(L.uid, n, L.pv?.[n] || 0).then((m) => { for (const k in m) F[k] = imgOk(m[k]); }).catch((e) => { delete pac[n]; throw e; });
const fotos = () => $$('[data-foto]').forEach((e) => { if (e.firstChild) return; olho ? olho.observe(e) : puxa(e); });

function desenha() {
  if (!L) return;
  const a = aberta(L), hoje = new Date(), h = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const bn = (L.banners || []).filter((b) => (!b.de || b.de <= h) && (!b.ate || b.ate >= h));
  const t = totais(sac), n = sac.reduce((s, l) => s + l.qtd, 0);
  app().innerHTML = `<header class="fachada ${L.capa ? 'cc' : ''}">${L.capa ? foto({ id: 'capa', foto: L.capa }, 'capa') : ''}<div class="fin">${logo(92)}<h1>${esc(L.nome || 'Sua loja')}</h1>${L.bio ? `<p class="lbio">${esc(L.bio)}</p>` : ''}<p class="linfo">${situacao()}<span>${esc(a.msg)}</span>${L.entrega?.on ? `<span>Entrega em ${esc(L.entrega.tempo || '40 a 60 min')}</span>` : ''}${L.retirada?.on ? `<span>Retirada em ${esc(L.retirada.tempo || '20 min')}</span>` : ''}</p>${L.wpp ? `<a class="wa" href="${wa(L.wpp)}" target="_blank" rel="noopener" aria-label="Falar pelo WhatsApp">${icWa()}</a>` : ''}</div></header>
<div class="loja">${bn.length ? `<div class="banners" tabindex="0" aria-label="Destaques">${bn.map((b) => `<button class="banner ${b.foto ? 'cf' : ''}" data-l="${b.link ? 'item' : 'nada'}" data-i="${esc(b.link || '')}">${foto(b, 'bf')}<span class="bt"><b>${esc(b.titulo)}</b>${b.texto ? `<i>${esc(b.texto)}</i>` : ''}</span></button>`).join('')}</div>` : ''}
<div class="lbarra"><nav class="lcats" aria-label="Categorias">${cats().map((c) => `<button data-l="cat" data-i="${esc(c)}">${esc(c)}</button>`).join('')}</nav>${L.itens.length > 7 ? `<label class="busca">${ic('busca', 19)}<input id="lbusca" type="search" placeholder="Buscar" aria-label="Buscar no cardápio" value="${esc(busca)}"></label>` : ''}</div>
<main id="lista" class="f-${['vitrine', 'revista', 'cardapio'].includes(L.formato) ? L.formato : 'vitrine'}">${lista()}</main>
<footer class="lpe"><button class="btn sec p" data-l="acesso">${ic('acesso', 19)}Letra, tema e acessibilidade</button><span>${marca(20)} Feito com Pedido Fácil</span></footer></div>
${n ? `<button class="btn flut" data-l="sacola">${ic('sacola', 22)}<span>${n} ${n === 1 ? 'item' : 'itens'}</span><b>${brl(t.total)}</b></button>` : ''}`;
  fotos();
}
const cats = () => [...new Set([...(L.cats || []), ...L.itens.map((i) => i.cat)])].filter((c) => c && L.itens.some((i) => i.cat === c));
function lista() {
  const q = norm(busca), v = L.itens.filter((i) => !q || norm(i.nome + ' ' + i.desc).includes(q));
  if (!L.itens.length) return '<p class="vazio">O cardápio ainda está sendo montado. Volte em breve.</p>';
  if (!v.length) return '<p class="vazio">Nada encontrado. Tente outra palavra.</p>';
  return cats().map((c) => { const x = v.filter((i) => i.cat === c); return x.length ? `<section class="lsec" data-cat="${esc(c)}"><h2>${esc(c)}</h2><div class="lgrade">${x.map((i) => `<button class="lit ${i.on === false ? 'off' : ''} ${i.foto ? '' : 'sf'}" data-l="item" data-i="${esc(i.id)}" ${i.on === false ? 'disabled' : ''}>${foto(i)}<span class="lt"><b>${esc(i.nome)}</b>${i.desc ? `<span class="ld">${esc(i.desc)}</span>` : ''}<span class="lp"><span>${i.on === false ? 'Esgotado hoje' : brl(i.preco)}</span>${i.antec > 0 ? `<span class="selo">Encomenda</span>` : ''}</span></span></button>`).join('')}</div></section>` : ''; }).join('');
}
const linhas = (ed) => sac.map((l, k) => `<div class="sl"><div><b>${l.qtd}x ${esc(l.nome)}</b>${l.ops.length ? `<span>${l.ops.map((o) => esc(o.nome)).join(', ')}</span>` : ''}${l.obs ? `<span>${esc(l.obs)}</span>` : ''}</div><div class="sr"><b>${brl(l.unit * l.qtd)}</b>${ed ? `<span class="qtd p"><button data-l="men" data-i="${k}" aria-label="Tirar um ${esc(l.nome)}">${ic(l.qtd > 1 ? 'menos' : 'lixo', 16)}</button><button data-l="mai" data-i="${k}" aria-label="Mais um ${esc(l.nome)}">${ic('mais', 16)}</button></span>` : ''}</div></div>`).join('');

/* ---------- item, sacola e entrega ---------- */
function gaveta(h, cls = '') { const g = $('#gaveta'), ab = g.hidden, y = g.querySelector('.cx')?.scrollTop || 0; g.className = 'lg ' + cls; g.innerHTML = `<div class="cx" role="dialog" aria-modal="true">${h}</div>`; g.hidden = false; modal(true); if (ab) { g.querySelector('.cx').scrollTop = 0; g.querySelector('button,input')?.focus({ preventScroll: true }); } else g.querySelector('.cx').scrollTop = y; fotos(); }
function fecha() { $('#gaveta').hidden = true; $('#gaveta').innerHTML = ''; modal(false); D = null; passo = ''; }
const opsDe = () => Object.entries(D.esc).flatMap(([g, os]) => os.map((o) => { const G = D.it.grupos.find((x) => x.id === g), O = G.ops.find((x) => x.id === o); return { g, o, nome: O.nome, preco: +O.preco || 0 }; }));
const telaAcesso = () => { passo = 'acesso'; gaveta(`<div class="cab"><h2 style="flex:1">Letra, tema e acessibilidade</h2><button class="ib" data-l="fecha" aria-label="Fechar">${ic('x')}</button></div><div class="pad"><p class="sub">Vale só neste aparelho.</p>${acessoForm(true)}</div>`); };
function telaItem() {
  const it = D.it, un = unitario(it, opsDe()), f = falta(it, D.esc);
  gaveta(`${it.foto ? foto(it, 'grande') : ''}<button class="ib fx" data-l="fecha" aria-label="Fechar">${ic('x')}</button><div class="pad"><h2>${esc(it.nome)}</h2><p class="preco">${brl(it.preco)}</p>${it.desc ? `<p class="sub">${esc(it.desc)}</p>` : ''}
${(it.grupos || []).filter((g) => g.ops.some((o) => o.on !== false)).map((g) => { const s = D.esc[g.id] || [], mx = +g.max || 99, mn = +g.min || 0; return `<fieldset class="grp"><legend><b>${esc(g.nome)}</b><span class="selo ${mn > s.length ? 'av' : mn ? 'ok' : ''}">${mn ? (mn > s.length ? `Falta escolher ${mn - s.length}` : 'Pronto') : 'Opcional'}</span></legend><p class="nota">${mn === mx ? `Escolha ${mn}.` : mn ? `Escolha de ${mn} a ${mx}.` : mx < 99 ? `Escolha até ${mx}.` : 'Escolha quantos quiser.'}</p>${g.ops.filter((o) => o.on !== false).map((o) => { const on = s.includes(o.id); return `<label class="opc"><input type="${mx === 1 && mn === 1 ? 'radio' : 'checkbox'}" name="${esc(g.id)}" data-g="${esc(g.id)}" value="${esc(o.id)}" ${on ? 'checked' : ''} ${!on && s.length >= mx && mx > 1 ? 'disabled' : ''}><span>${esc(o.nome)}</span>${o.preco > 0 ? `<i>+ ${brl(o.preco)}</i>` : ''}</label>`; }).join('')}</fieldset>`; }).join('')}
<label class="cp">Alguma observação?<textarea id="lobs" maxlength="140" rows="2" placeholder="Ex.: sem cebola">${esc(D.obs)}</textarea></label></div>
<div class="pe"><span class="qtd"><button data-l="q-" aria-label="Tirar um">${ic('menos')}</button><b>${D.qtd}</b><button data-l="q+" aria-label="Mais um">${ic('mais')}</button></span><button class="btn ent" data-l="poe" ${f ? 'aria-disabled="true"' : ''}><span>Adicionar</span><span>${brl(un * D.qtd)}</span></button></div>`, 'item');
}
const cli = () => (D && D.cli) || { nome: '', tel: '', tipo: L.entrega?.on ? 'entrega' : 'retirada', bairroId: '', end: '', comp: '', obs: '', ...(pega(':cli') || {}) };
function telaFechar() {
  passo = 'fechar'; if (!D?.cli) { const c = cli(); if (c.tipo === 'entrega' && !L.entrega?.on) c.tipo = 'retirada'; if (c.tipo === 'retirada' && !L.retirada?.on) c.tipo = 'entrega'; D = { cli: c }; }
  const c = D.cli, bs = L.entrega?.bairros || [], b = bs.find((x) => x.id === c.bairroId), t = totais(sac, c.tipo === 'entrega' ? +b?.taxa || 0 : 0, cupom), a = aberta(L), an = antec(), pode = L.agendar?.on || an > 0;
  if (an > 0 || (!a.on && L.agendar?.on)) c.quando = 'data'; else if (!pode) c.quando = 'ja';
  const dias = c.quando === 'data' ? diasEncomenda(L, an) : []; if (c.quando === 'data' && !dias.includes(c.dia)) c.dia = dias[0] || '';
  const hs = c.quando === 'data' && c.dia ? horasDoDia(L, c.dia) : []; if (!hs.includes(c.hora)) c.hora = hs[0] || '';
  const vai = sac.length && (c.quando === 'data' ? c.dia && c.hora : a.on), N = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  gaveta(`<div class="cab"><button class="ib" data-l="fecha" aria-label="Voltar">${ic('esq')}</button><h2>Seu pedido</h2></div><div class="pad">
${a.on ? '' : `<p class="faixa av">${ic('relogio')}<span>A loja está fechada agora. ${esc(a.msg)}.${pode ? ' Você pode deixar encomendado.' : ''}</span></p>`}
<section>${linhas(true) || '<p class="vazio">Sua sacola está vazia.</p>'}</section>
<fieldset class="tipo"><legend>Como você quer receber?</legend>${L.entrega?.on ? `<label><input type="radio" name="tipo" value="entrega" data-c="tipo" ${c.tipo === 'entrega' ? 'checked' : ''}><span><b>Entrega</b>${esc(L.entrega.tempo || '')}</span></label>` : ''}${L.retirada?.on ? `<label><input type="radio" name="tipo" value="retirada" data-c="tipo" ${c.tipo === 'retirada' ? 'checked' : ''}><span><b>Retirar no local</b>${esc(L.retirada.tempo || '')}</span></label>` : ''}</fieldset>
${pode ? `<fieldset class="tipo"><legend>Para quando?</legend>${an > 0 || !a.on ? '' : `<label><input type="radio" name="qd" value="ja" data-c="quando" ${c.quando !== 'data' ? 'checked' : ''}><span><b>O quanto antes</b>${esc(c.tipo === 'entrega' ? L.entrega?.tempo || '' : L.retirada?.tempo || '')}</span></label>`}<label><input type="radio" name="qd" value="data" data-c="quando" ${c.quando === 'data' ? 'checked' : ''}><span><b>Escolher dia e hora</b>${an > 0 ? `Pede ${an} ${an === 1 ? 'dia' : 'dias'} de antecedência` : 'Encomenda'}</span></label></fieldset>${c.quando === 'data' ? (dias.length ? `<div class="g2"><label class="cp">Dia<select data-c="dia">${dias.map((d) => `<option value="${d}" ${d === c.dia ? 'selected' : ''}>${N[new Date(d + 'T12:00').getDay()]}, ${dm(d)}</option>`).join('')}</select></label><label class="cp">Hora<select data-c="hora">${hs.map((h) => `<option ${h === c.hora ? 'selected' : ''}>${h}</option>`).join('')}</select></label></div>` : '<p class="faixa av">Sem dias livres para encomenda.</p>') : ''}` : ''}
<div class="g2"><label class="cp">Seu nome<input data-c="nome" autocomplete="name" maxlength="60" value="${esc(c.nome)}"></label><label class="cp">Seu WhatsApp<input data-c="tel" type="tel" autocomplete="tel" maxlength="20" placeholder="(11) 99999-9999" value="${esc(c.tel)}"></label></div>
${c.tipo === 'entrega' ? `<label class="cp">Bairro<select data-c="bairroId"><option value="">Escolha o bairro</option>${bs.map((x) => `<option value="${esc(x.id)}" ${x.id === c.bairroId ? 'selected' : ''}>${esc(x.nome)} (${x.taxa > 0 ? brl(x.taxa) : 'grátis'})</option>`).join('')}</select></label><label class="cp">Rua e número<input data-c="end" autocomplete="street-address" maxlength="120" value="${esc(c.end)}"></label><label class="cp">Complemento ou referência (opcional)<input data-c="comp" maxlength="80" value="${esc(c.comp)}"></label>` : L.retirada?.end ? `<p class="faixa">${ic('pino')}<span>Retire em: <b>${esc(L.retirada.end)}</b></span></p>` : ''}
<label class="cp">Observação do pedido (opcional)<input data-c="obs" maxlength="200" value="${esc(c.obs)}"></label>
${(L.cupons || []).length ? (cupom ? `<p class="faixa">${ic('cupom')}<span style="flex:1">Cupom <b>${esc(cupom.codigo)}</b></span><button class="ib" data-l="tiracupom" aria-label="Tirar cupom">${ic('x', 18)}</button></p>` : `<div class="cupl"><label class="cp">Tem cupom?<input id="lcup" maxlength="20" autocapitalize="characters" autocomplete="off"></label><button class="btn sec" data-l="cupom">Aplicar</button></div>`) : ''}
<div class="tot"><span>Itens</span><b>${brl(t.sub)}</b></div>${c.tipo === 'entrega' ? `<div class="tot"><span>Entrega</span><b>${b ? (t.taxa ? brl(t.taxa) : 'Grátis') : 'Escolha o bairro'}</b></div>` : ''}${t.desc ? `<div class="tot"><span>Desconto</span><b>− ${brl(t.desc)}</b></div>` : ''}<div class="tot gr"><span>Total</span><b>${brl(t.total)}</b></div></div>
<div class="pe"><button class="btn" data-l="envia" ${vai ? '' : 'disabled'}>${ic('pix')}Pagar com Pix</button></div>`, 'largo');
}
let enviando = false, cupom = null;
const antec = () => Math.max(0, ...sac.map((l) => +L.itens.find((i) => i.id === l.id)?.antec || 0));
async function usaCupom() {
  const v = ($('#lcup')?.value || '').trim(); if (!v) return aviso('Escreva o código do cupom.');
  const h = await hash(slug + '|' + norm(v)), c = (L.cupons || []).find((x) => x.h === h), hoje = new Date().toLocaleDateString('sv');
  if (!c || (c.ate && c.ate < hoje)) return aviso('Este cupom não existe ou já venceu.', 3500);
  const s = totais(sac).sub; if (s < (+c.min || 0)) return aviso(`Este cupom vale a partir de ${brl(c.min)}.`, 3500);
  cupom = { ...c, codigo: v.toUpperCase() }; aviso('Cupom aplicado'); telaFechar();
}
async function envia() {
  if (enviando) return; const c = D.cli, b = (L.entrega?.bairros || []).find((x) => x.id === c.bairroId), foco = (k, m) => { aviso(m, 3500); $(`#gaveta [data-c="${k}"]`)?.focus(); };
  if (c.nome.trim().length < 2) return foco('nome', 'Escreva seu nome.');
  if (dig(c.tel).length < 10) return foco('tel', 'Escreva seu WhatsApp com DDD.');
  if (c.tipo === 'entrega') { if (!b) return foco('bairroId', 'Escolha o bairro da entrega.'); if (c.end.trim().length < 5) return foco('end', 'Escreva a rua e o número.'); const s = totais(sac).sub; if (s < (+L.entrega.minimo || 0)) return aviso(`A entrega é a partir de ${brl(L.entrega.minimo)}. Faltam ${brl(L.entrega.minimo - s)}.`, 4500); }
  if (c.quando !== 'data' && !aberta(L).on) return aviso('A loja acabou de fechar. ' + aberta(L).msg + '.', 4000);
  if (Date.now() - (pega(':ult') || 0) < 15e3) return aviso('Aguarde alguns segundos para fazer outro pedido.');
  const t = totais(sac, c.tipo === 'entrega' ? +b.taxa || 0 : 0, cupom), pid = id(), agora = Date.now();
  const p = { id: pid, uid: L.uid, slug, cod: pid.slice(0, 4).toUpperCase(), st: 'novo', nome: c.nome.trim(), tel: dig(c.tel), tipo: c.tipo, bairro: c.tipo === 'entrega' ? b.nome : '', bairroId: c.tipo === 'entrega' ? b.id : '', end: c.tipo === 'entrega' ? [c.end.trim(), c.comp.trim()].filter(Boolean).join(', ') : '', obs: c.obs.trim(), itens: sac.map((l) => clone({ id: l.id, nome: l.nome, qtd: l.qtd, unit: l.unit, ops: l.ops, obs: l.obs })), sub: t.sub, taxa: t.taxa, desc: t.desc, cupom: t.desc ? cupom.codigo : '', para: c.quando === 'data' ? `${c.dia} ${c.hora}` : '', total: t.total };
  enviando = true; const bt = $('#gaveta [data-l=envia]'); bt.disabled = true; bt.textContent = 'Enviando…';
  try {
    await B.pedir(L, p); guarda(':cli', { ...c, obs: '', quando: 'ja', dia: '', hora: '' }); cupom = null; guarda(':ult', agora); guarda(':p:' + pid, { ...p, criado: agora }); sac = []; guarda(':sac', sac);
    ped = { ...p, criado: agora }; fecha(); history.pushState({}, '', `/${slug}?p=${pid}`); acompanha(); scrollTo(0, 0);
  } catch (e) { console.error(e); aviso(L.wpp ? 'Não foi possível enviar agora. Fale direto pelo WhatsApp.' : 'Não foi possível enviar agora. Tente de novo.', 5000); telaFechar(); } finally { enviando = false; }
}

/* ---------- Pix e acompanhamento ---------- */
let para;
function acompanha() { para?.(); st = null; telaPedido(); para = B.status(ped.id, (s) => { st = s; telaPedido(); }); }
function telaPedido() {
  const p = ped, s = st?.st || 'novo', ret = p.tipo === 'retirada', cod = p.cod || st?.cod || '';
  const E = [['novo', 'Pedido recebido', 'A loja confere o Pix e avisa você.'], ['preparo', 'Em preparo', 'Pagamento confirmado.'], ['pronto', ret ? 'Pronto para retirar' : 'Saiu para entrega', ret ? L.retirada?.end || '' : ''], ['fim', ret ? 'Retirado' : 'Entregue', '']], at = E.findIndex((x) => x[0] === s);
  const px = p.total ? pixCopia(L.pix || {}, p.total, cod) : '';
  const msg = `Oi! Fiz o pedido ${cod}${p.nome ? ', em nome de ' + p.nome : ''}${p.total ? ', no valor de ' + brl(p.total) : ''}. Segue o comprovante do Pix.`;
  app().innerHTML = `<div class="loja ped"><header class="ltopo">${logo(48)}<div class="lnome"><h1>${esc(L.nome)}</h1><p>Pedido ${esc(cod)}${p.para ? ` para ${dm(p.para)} às ${esc(p.para.slice(11))}` : ''}</p></div></header>
${s === 'cancelado' ? `<div class="faixa er">${ic('alerta')}<span>Este pedido foi cancelado. ${L.wpp ? 'Fale com a loja pelo WhatsApp se precisar.' : ''}</span></div>` : ''}
<div class="pcols">${s === 'novo' && p.total ? `<section class="cart"><p class="sub">Falta só o Pix</p><p class="vgr">${brl(p.total)}</p>${px ? `<div class="qr" role="img" aria-label="QR Code do Pix">${qrSvg(px)}</div><button class="btn" data-l="copia">${ic('copiar')}Copiar código Pix</button><p class="nota">No app do banco, escolha Pix copia e cola.${L.pix.nome ? ` Confira se o nome é <b>${esc(L.pix.nome)}</b>.` : ''}</p>` : '<p class="faixa av">Combine o pagamento com a loja pelo WhatsApp.</p>'}${L.wpp ? `<a class="btn sec" href="${wa(L.wpp, msg)}" target="_blank" rel="noopener"><span class="wa p">${icWa(18)}</span>Já paguei, enviar comprovante</a>` : ''}</section>` : ''}
<section class="cart"><h2>Acompanhe</h2><ol class="pas">${E.map((x, k) => `<li class="${s === 'cancelado' ? '' : k < at || (k === at && s === 'fim') ? 'ok' : k === at ? 'on' : ''}"><i>${k < at || (k === at && s === 'fim') ? ic('ok', 14, 3) : ''}</i><div><b>${x[1]}</b>${k === at && x[2] && s !== 'cancelado' ? `<span>${esc(x[2])}</span>` : ''}</div></li>`).join('')}</ol><p class="nota">Esta página se atualiza sozinha. Guarde o link.</p></section>
${p.itens ? `<section class="cart"><h2>O que você pediu</h2>${p.itens.map((l) => `<div class="sl"><div><b>${+l.qtd}x ${esc(l.nome)}</b>${l.ops?.length ? `<span>${l.ops.map((o) => esc(o.nome)).join(', ')}</span>` : ''}${l.obs ? `<span>${esc(l.obs)}</span>` : ''}</div><b>${brl(l.unit * l.qtd)}</b></div>`).join('')}${p.taxa ? `<div class="tot"><span>Entrega</span><b>${brl(p.taxa)}</b></div>` : ''}${p.desc ? `<div class="tot"><span>Desconto</span><b>− ${brl(p.desc)}</b></div>` : ''}<div class="tot gr"><span>Total</span><b>${brl(p.total)}</b></div></section>` : ''}</div>
<button class="btn sec" data-l="volta">Voltar para a loja</button></div>`;
}

/* ---------- eventos ---------- */
function eventos() {
  document.addEventListener('click', (e) => {
    if (e.target.id === 'gaveta') return fecha();
    const ac = e.target.closest('[data-ac]'); if (ac) { acessoClique(ac); tema(L, true); telaAcesso(); return focaAcesso(ac); }
    const b = e.target.closest('[data-l]'); if (!b) return; if (b.dataset.l === 'acesso') return telaAcesso(); const a = b.dataset.l, i = b.dataset.i;
    if (a === 'item') { const it = L.itens.find((x) => x.id === i); if (!it || it.on === false) return aviso('Este item está esgotado hoje.'); D = { it, qtd: 1, obs: '', esc: {} }; return telaItem(); }
    if (a === 'cat') { const s = $$('.lsec').find((x) => x.dataset.cat === i); return s?.scrollIntoView({ behavior: acesso().calmo || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    if (a === 'fecha') { fecha(); return desenha(); }
    if (a === 'q+' || a === 'q-') { D.qtd = Math.min(50, Math.max(1, D.qtd + (a === 'q+' ? 1 : -1))); return telaItem(); }
    if (a === 'poe') {
      const f = falta(D.it, D.esc); if (f) { aviso(`Escolha em "${f.nome}" antes de adicionar.`, 3000); return $(`[data-g="${CSS.escape(f.id)}"]`)?.focus(); }
      const ops = opsDe(), n = { id: D.it.id, nome: D.it.nome, qtd: D.qtd, unit: unitario(D.it, ops), ops, obs: D.obs.trim() }, ig = sac.find((l) => l.id === n.id && l.obs === n.obs && JSON.stringify(l.ops) === JSON.stringify(n.ops));
      if (ig) ig.qtd = Math.min(50, ig.qtd + n.qtd); else sac.push(n); if (!PREVIA) guarda(':sac', sac); fecha(); desenha(); return aviso('Adicionado à sacola');
    }
    if (a === 'mai' || a === 'men') { const l = sac[+i]; l.qtd = Math.min(50, l.qtd + (a === 'mai' ? 1 : -1)); if (l.qtd < 1) sac.splice(+i, 1); if (!PREVIA) guarda(':sac', sac); if (passo) { if (!sac.length) { fecha(); return desenha(); } return telaFechar(); } return desenha(); }
    if (a === 'sacola') { if (PREVIA) return aviso('Esta é só uma prévia.'); return telaFechar(); }
    if (a === 'cupom') return usaCupom();
    if (a === 'tiracupom') { cupom = null; return telaFechar(); }
    if (a === 'envia') return envia();
    if (a === 'copia') return copiar(pixCopia(L.pix, ped.total, ped.cod), 'Código Pix copiado');
    if (a === 'volta') { para?.(); ped = null; history.pushState({}, '', '/' + slug); desenha(); scrollTo(0, 0); }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'lbusca') { busca = t.value; $('#lista').innerHTML = lista(); return fotos(); }
    if (t.id === 'lobs') D.obs = t.value;
    if (t.dataset.c && t.type !== 'radio') D.cli[t.dataset.c] = t.value;
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.g) { const g = t.dataset.g, s = D.esc[g] || []; D.esc[g] = t.type === 'radio' ? [t.value] : t.checked ? [...s, t.value] : s.filter((x) => x !== t.value); const v = t.value; telaItem(); $$(`[data-g="${CSS.escape(g)}"]`).find((x) => x.value === v)?.focus({ preventScroll: true }); }
    if (['tipo', 'bairroId', 'quando', 'dia', 'hora'].includes(t.dataset.c)) { D.cli[t.dataset.c] = t.value; const c = t.dataset.c, v = t.value; telaFechar(); ($$(`#gaveta [data-c="${c}"]`).find((x) => x.type !== 'radio' || x.value === v))?.focus({ preventScroll: true }); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#gaveta').hidden) { fecha(); desenha(); } });
  if (!PREVIA) addEventListener('popstate', () => { const p = new URLSearchParams(location.search).get('p'); para?.(); fecha(); if (p) { ped = pega(':p:' + p) || { id: p }; acompanha(); } else { ped = null; desenha(); } });
}
