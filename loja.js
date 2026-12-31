/* A loja que o cliente abre pelo link. */
import { $, $$, esc, id, cent, brl, dig, wa, imgOk, tema, ic, icWa, marca, aviso, copiar, num, norm, clone, hash, dm, acesso, acessoForm, acessoClique, focaAcesso, modal, FORMATOS, SITE } from './util.js';
import { porCep, porGps } from './lugar.js';
import { SERVICO_URL } from './config.js';
import { DEMO } from './dados.js';
import { grupoTam, linkOk, porRaio, taxaRaio, aberta, falta, unitario, totais, pixCopia, horasDoDia, diasEncomenda, leveTambem, NA_HORA } from './calculo.js';
import qrcode from './qr.js';

let B, L, slug, PREVIA = false, F = {}, sac = [], busca = '', D = null, passo = '', ped = null, st = null, MESA = '', cob = null, AV = { n: 0, txt: '' };
const K = () => 'pfl:' + slug, guarda = (k, v) => { try { localStorage.setItem(K() + k, JSON.stringify(v)); } catch { /* navegador sem memória */ } }, pega = (k) => { try { return JSON.parse(localStorage.getItem(K() + k)); } catch { return null; } };
const app = () => $('#app');
export const qrSvg = (t, tam = 4) => { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: tam, margin: tam * 3, scalable: true }); };

export async function abrir(banco, s, pid) {
  B = banco; slug = s;
  L = await B.loja(slug, pid ? 36e5 : undefined);
  if (!L || L.on === false || (L.ate && L.ate < Date.now())) { app().innerHTML = `<div class="centro">${marca(64)}<h1>Loja não encontrada</h1><p class="sub">${L ? 'Esta loja está fora do ar no momento.' : 'Confira se o link está certo ou fale com quem enviou.'}</p></div>`; return; }
  document.title = L.nome || 'Pedido Fácil'; leMesa();
  tema(L, true); sac = (pega(':sac') || []).filter((l) => L.itens.some((i) => i.id === l.id && i.on !== false));
  sac.forEach((l) => { const it = L.itens.find((i) => i.id === l.id); l.ops = l.ops.map((o) => { const n = it.grupos?.find((g) => g.id === o.g)?.ops.find((x) => x.id === o.o && x.on !== false); return n ? { ...o, nome: n.nome, preco: +n.preco || 0 } : null; }).filter(Boolean); l.nome = it.nome; l.unit = unitario(it, l.ops); });
  sac = sac.filter((l) => !falta(L.itens.find((i) => i.id === l.id), l.ops.reduce((a, o) => ((a[o.g] = a[o.g] || []).push(o.o), a), {})));
  eventos();
  if (pid && /^[a-z0-9]{10,40}$/.test(pid)) { ped = pega(':p:' + pid) || { id: pid }; acompanha(); voltaPago(); } else desenha();
  setInterval(() => { if (!ped && !passo && $('#gaveta').hidden) { const h = $('#hora'); if (h) h.outerHTML = situacao(); } }, 6e4);
}
// pedido na mesa: o QR Code de cada mesa abre a loja com ?m=número
function leMesa() {
  const q = new URLSearchParams(location.search).get('m'), ok = (m) => L.mesas?.on && /^\d{1,3}$/.test(m || '') && +m >= 1 && +m <= (+L.mesas.n || 0); let g = ''; try { g = sessionStorage.getItem(K() + ':mesa'); } catch { /* sem memória */ }
  MESA = ok(q) ? String(+q) : ok(g) ? g : ''; try { MESA ? sessionStorage.setItem(K() + ':mesa', MESA) : sessionStorage.removeItem(K() + ':mesa'); } catch { /* sem memória */ }
}
const casa = () => '/' + slug + (MESA ? '?m=' + MESA : '');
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
  app().innerHTML = `<header class="fachada ${L.capa ? 'cc' : ''}">${L.capa ? foto({ id: 'capa', foto: L.capa }, 'capa') : ''}<div class="fin">${logo(92)}<h1>${esc(L.nome || 'Sua loja')}</h1>${L.bio ? `<p class="lbio">${esc(L.bio)}</p>` : ''}${MESA ? `<p class="mesa">Mesa ${MESA}</p>` : ''}<p class="linfo">${situacao()}<span>${esc(a.msg)}</span>${L.aval?.n ? `<span aria-label="Nota ${esc(L.aval.m)} de 5, ${+L.aval.n} avaliações">★ ${String(L.aval.m).replace('.', ',')} (${+L.aval.n})</span>` : ''}${MESA ? '' : L.entrega?.on ? `<span>Entrega em ${esc(L.entrega.tempo || '40 a 60 min')}</span>` : ''}${!MESA && L.retirada?.on ? `<span>Retirada em ${esc(L.retirada.tempo || '20 min')}</span>` : ''}</p>${L.wpp ? `<a class="wa" href="${wa(L.wpp)}" target="_blank" rel="noopener" aria-label="Falar pelo WhatsApp">${icWa()}</a>` : ''}</div></header>
<div class="loja">${bn.length ? `<div class="banners" tabindex="0" aria-label="Destaques">${bn.map((b) => `<button class="banner ${b.foto ? 'cf' : ''}" data-l="${b.link ? 'item' : 'nada'}" data-i="${esc(b.link || '')}">${foto(b, 'bf')}<span class="bt"><b>${esc(b.titulo)}</b>${b.texto ? `<i>${esc(b.texto)}</i>` : ''}</span></button>`).join('')}</div>` : ''}
<div class="lbarra"><nav class="lcats" aria-label="Categorias">${cats().map((c) => `<button data-l="cat" data-i="${esc(c)}">${esc(c)}</button>`).join('')}</nav>${L.itens.length > 7 ? `<label class="busca">${ic('busca', 19)}<input id="lbusca" type="search" placeholder="Buscar" aria-label="Buscar no cardápio" value="${esc(busca)}"></label>` : ''}</div>
<main id="lista" class="f-${Object.hasOwn(FORMATOS, L.formato) ? L.formato : 'vitrine'}">${lista()}</main>
<footer class="lpe"><button class="btn sec p" data-l="acesso">${ic('acesso', 19)}Letra, tema e acessibilidade</button><a class="feito" href="${SITE}" target="_blank" rel="noopener"><span>${marca(26)}<b>Feito com Pedido Fácil</b></span><small>by cavyapp</small></a></footer></div>
${n ? `<button class="btn flut" data-l="sacola">${ic('sacola', 22)}<span>${n} ${n === 1 ? 'item' : 'itens'}</span><b>${brl(t.total)}</b></button>` : ''}`;
  fotos();
}
const cats = () => [...new Set([...(L.cats || []), ...L.itens.map((i) => i.cat)])].filter((c) => c && L.itens.some((i) => i.cat === c));
function lista() {
  const q = norm(busca), v = L.itens.filter((i) => !(MESA && i.antec > 0)).filter((i) => !q || norm(i.nome + ' ' + i.desc).includes(q));
  if (!L.itens.length) return '<p class="vazio">O cardápio ainda está sendo montado. Volte em breve.</p>';
  if (!v.length) return '<p class="vazio">Nada encontrado. Tente outra palavra.</p>';
  return cats().map((c) => { const x = v.filter((i) => i.cat === c); return x.length ? `<section class="lsec" data-cat="${esc(c)}"><h2>${esc(c)}</h2><div class="lgrade">${x.map((i) => `<button class="lit ${i.on === false ? 'off' : ''} ${i.foto ? '' : 'sf'}" data-l="item" data-i="${esc(i.id)}" ${i.on === false ? 'disabled' : ''}>${foto(i)}<span class="lt"><b>${esc(i.nome)}</b>${i.desc ? `<span class="ld">${esc(i.desc)}</span>` : ''}<span class="lp"><span>${i.on === false ? 'Esgotado hoje' : (grupoTam(i) ? '<small>a partir de</small> ' : '') + brl(i.preco)}</span>${i.antec > 0 ? `<span class="selo">Encomenda</span>` : ''}</span></span></button>`).join('')}</div></section>` : ''; }).join('');
}
const linhas = (ed) => sac.map((l, k) => `<div class="sl"><div><b>${l.qtd}x ${esc(l.nome)}</b>${l.ops.length ? `<span>${l.ops.map((o) => esc(o.nome)).join(', ')}</span>` : ''}${l.obs ? `<span>${esc(l.obs)}</span>` : ''}</div><div class="sr"><b>${brl(l.unit * l.qtd)}</b>${ed ? `<span class="qtd p"><button data-l="men" data-i="${k}" aria-label="Tirar um ${esc(l.nome)}">${ic(l.qtd > 1 ? 'menos' : 'lixo', 16)}</button><button data-l="mai" data-i="${k}" aria-label="Mais um ${esc(l.nome)}">${ic('mais', 16)}</button></span>` : ''}</div></div>`).join('');

/* ---------- item, sacola e entrega ---------- */
function gaveta(h, cls = '') { const g = $('#gaveta'), ab = g.hidden, y = g.querySelector('.cx')?.scrollTop || 0; g.className = 'lg ' + cls; g.innerHTML = `<div class="cx" role="dialog" aria-modal="true">${h}</div>`; g.hidden = false; modal(true); if (ab) { g.querySelector('.cx').scrollTop = 0; g.querySelector('button,input')?.focus({ preventScroll: true }); } else g.querySelector('.cx').scrollTop = y; fotos(); }
function fecha() { $('#gaveta').hidden = true; $('#gaveta').innerHTML = ''; modal(false); D = null; passo = ''; }
const opsDe = () => Object.entries(D.esc).flatMap(([g, os]) => os.map((o) => { const G = D.it.grupos.find((x) => x.id === g), O = G.ops.find((x) => x.id === o); return { g, o, nome: O.nome, preco: +O.preco || 0 }; }));
const telaAcesso = () => { passo = 'acesso'; gaveta(`<div class="cab"><h2 style="flex:1">Letra, tema e acessibilidade</h2><button class="ib" data-l="fecha" aria-label="Fechar">${ic('x')}</button></div><div class="pad"><p class="sub">Vale só neste aparelho.</p>${acessoForm(true)}</div>`); };
function telaItem() {
  const it = D.it, un = unitario(it, opsDe()), f = falta(it, D.esc);
  gaveta(`${it.foto ? foto(it, 'grande') : ''}<button class="ib fx" data-l="fecha" aria-label="Fechar">${ic('x')}</button><div class="pad"><h2>${esc(it.nome)}</h2><p class="preco">${grupoTam(it) ? 'A partir de ' : ''}${brl(it.preco)}</p>${it.desc ? `<p class="sub">${esc(it.desc)}</p>` : ''}
${(it.grupos || []).filter((g) => g.ops.some((o) => o.on !== false)).map((g) => { const s = D.esc[g.id] || [], mx = +g.max || 99, mn = +g.min || 0; return `<fieldset class="grp"><legend><b>${esc(g.nome)}</b><span class="selo ${mn > s.length ? 'av' : mn ? 'ok' : ''}">${mn ? (mn > s.length ? `Falta escolher ${mn - s.length}` : 'Pronto') : 'Opcional'}</span></legend><p class="nota">${mn === mx ? `Escolha ${mn}.` : mn ? `Escolha de ${mn} a ${mx}.` : mx < 99 ? `Escolha até ${mx}.` : 'Escolha quantos quiser.'}</p>${g.ops.filter((o) => o.on !== false).map((o) => { const on = s.includes(o.id); return `<label class="opc"><input type="${mx === 1 && mn === 1 ? 'radio' : 'checkbox'}" name="${esc(g.id)}" data-g="${esc(g.id)}" value="${esc(o.id)}" ${on ? 'checked' : ''} ${!on && s.length >= mx && mx > 1 ? 'disabled' : ''}><span>${esc(o.nome)}</span>${g.tam ? `<i>${brl((+it.preco || 0) + (+o.preco || 0))}</i>` : o.preco > 0 ? `<i>+ ${brl(o.preco)}</i>` : ''}</label>`; }).join('')}</fieldset>`; }).join('')}
<label class="cp">Alguma observação?<textarea id="lobs" maxlength="140" rows="2" placeholder="Ex.: sem cebola">${esc(D.obs)}</textarea></label></div>
<div class="pe"><span class="qtd"><button data-l="q-" aria-label="Tirar um">${ic('menos')}</button><b>${D.qtd}</b><button data-l="q+" aria-label="Mais um">${ic('mais')}</button></span><button class="btn ent" data-l="poe" ${f ? 'aria-disabled="true"' : ''}><span>Adicionar</span><span>${brl(un * D.qtd)}</span></button></div>`, 'item');
}
// sugestões na sacola; se o item tem escolhas, abre para o cliente montar e depois volta
const leva = () => { const l = L.leve === false ? [] : leveTambem(L.itens, sac, totais(sac).sub, MESA ? 0 : antec()); return l.length ? `<section class="leve"><h3>Leve também</h3>${l.map((i) => `<div class="lv">${i.foto ? foto(i) : ''}<div><b>${esc(i.nome)}</b><span>${grupoTam(i) ? 'a partir de ' : ''}${brl(i.preco)}</span></div><button class="btn sec p" data-l="leva" data-i="${esc(i.id)}" aria-label="Adicionar ${esc(i.nome)}">${ic('mais', 18, 2.4)}Adicionar</button></div>`).join('')}</section>` : ''; };
// formas de pagar: com a confirmação automática ligada, a cobrança sai na conta da própria loja
const auto = () => SERVICO_URL && ['ip', 'mp'].includes(L.auto) ? L.auto : '', ehAuto = (p) => p.pag === 'online' || (p.pag === 'pix' && auto() === 'mp');
const formasDe = () => { const a = auto(), l = a === 'ip' ? ['online'] : a === 'mp' ? ['pix', 'online'] : [L.pix?.chave && 'pix', L.linkpag?.on && linkOk(L.linkpag.url) && 'link']; return [...l, ...(MESA ? ['caixa'] : [L.cartao?.on && 'cartao', L.dinheiro?.on && 'dinheiro'])].filter(Boolean); };
const cli = () => (D && D.cli) || { nome: '', tel: '', tipo: L.entrega?.on ? 'entrega' : 'retirada', bairroId: '', cep: '', geo: null, bairro: '', end: '', comp: '', obs: '', ...(pega(':cli') || {}) };
// onde entregar: devolve a taxa, ou o motivo de ainda não dar
function onde(c) {
  if (c.tipo !== 'entrega') return { ok: true, taxa: 0 }; const e = L.entrega;
  if (!porRaio(e)) { const b = (e.bairros || []).find((x) => x.id === c.bairroId); return b ? { ok: true, taxa: +b.taxa || 0, b } : { campo: 'bairroId', falta: 'Escolha o bairro', msg: 'Escolha o bairro da entrega.' }; }
  const r = taxaRaio(e, c.geo); if (!r) return { campo: 'cep', falta: 'Informe o CEP', msg: 'Escreva o CEP ou use sua localização.' };
  return r.dentro ? { ok: true, ...r } : { ...r, campo: 'cep', falta: 'Fora da área', msg: `Este endereço fica a ${kmT(r.km)}. A loja entrega até ${kmT(r.max)}.` };
}
const kmT = (v) => String(v).replace('.', ',') + ' km';
let buscando = '';
async function acha(c, f, por) {
  buscando = por; if (por === 'cep' && /, $/.test(c.end)) { c.end = ''; c.bairro = ''; } telaFechar();
  try { const x = await f(); c.geo = x.lat ? { lat: Math.round(x.lat * 1e4) / 1e4, lng: Math.round(x.lng * 1e4) / 1e4 } : null; c.por = por; if (por === 'cep') { if (x.rua && !c.end.startsWith(x.rua)) c.end = x.rua + ', '; c.bairro = x.bairro || c.bairro; if (!c.geo) aviso('Este CEP vale para a cidade toda. Toque em "Usar minha localização".', 5000); } } catch (e) { c.geo = null; aviso(e.message, 4500); }
  buscando = ''; if (passo === 'fechar' && D?.cli === c) { telaFechar(); if (c.geo) { const i = $('#gaveta [data-c=end]'); i?.focus({ preventScroll: true }); i?.setSelectionRange(i.value.length, i.value.length); } }
}
function telaFechar() {
  passo = 'fechar'; if (!D?.cli) { const c = cli(); if (MESA) c.tipo = 'mesa'; else if (c.tipo === 'mesa') c.tipo = 'entrega'; if (c.tipo === 'entrega' && !L.entrega?.on) c.tipo = 'retirada'; if (c.tipo === 'retirada' && !L.retirada?.on) c.tipo = 'entrega'; D = { cli: c }; }
  const c = D.cli, bs = L.entrega?.bairros || [], ond = onde(c), raio = porRaio(L.entrega), t = totais(sac, ond.taxa || 0, cupom), a = aberta(L), an = antec(), pode = !MESA && (L.agendar?.on || an > 0);
  if (pode && (an > 0 || !a.on)) c.quando = 'data'; else if (!pode) c.quando = 'ja';
  const formas = formasDe(); if (!formas.includes(c.pag)) c.pag = formas[0] || 'pix';
  const a0 = auto(), noLocal = c.tipo === 'entrega' ? 'Na entrega' : 'Na retirada';
  const dias = c.quando === 'data' ? diasEncomenda(L, an) : []; if (c.quando === 'data' && !dias.includes(c.dia)) c.dia = dias[0] || '';
  const hs = c.quando === 'data' && c.dia ? horasDoDia(L, c.dia) : []; if (!hs.includes(c.hora)) c.hora = hs[0] || '';
  const vai = sac.length && (c.quando === 'data' ? c.dia && c.hora : a.on), N = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  gaveta(`<div class="cab"><button class="ib" data-l="fecha" aria-label="Voltar">${ic('esq')}</button><h2>Seu pedido</h2></div><div class="pad">
${a.on ? '' : `<p class="faixa av">${ic('relogio')}<span>A loja está fechada agora. ${esc(a.msg)}.${pode ? ' Você pode deixar encomendado.' : ''}</span></p>`}
<section>${linhas(true) || '<p class="vazio">Sua sacola está vazia.</p>'}</section>${leva()}
${MESA ? `<p class="faixa">${ic('sacola')}<span style="flex:1">Vamos levar na <b>mesa ${MESA}</b></span><button class="btn sec p" data-l="semmesa">Não estou na mesa</button></p>` : `<fieldset class="tipo"><legend>Como você quer receber?</legend>${L.entrega?.on ? `<label><input type="radio" name="tipo" value="entrega" data-c="tipo" ${c.tipo === 'entrega' ? 'checked' : ''}><span><b>Entrega</b>${esc(L.entrega.tempo || '')}</span></label>` : ''}${L.retirada?.on ? `<label><input type="radio" name="tipo" value="retirada" data-c="tipo" ${c.tipo === 'retirada' ? 'checked' : ''}><span><b>Retirar no local</b>${esc(L.retirada.tempo || '')}</span></label>` : ''}</fieldset>`}
${pode ? `<fieldset class="tipo"><legend>Para quando?</legend>${an > 0 || !a.on ? '' : `<label><input type="radio" name="qd" value="ja" data-c="quando" ${c.quando !== 'data' ? 'checked' : ''}><span><b>O quanto antes</b>${esc(c.tipo === 'entrega' ? L.entrega?.tempo || '' : L.retirada?.tempo || '')}</span></label>`}<label><input type="radio" name="qd" value="data" data-c="quando" ${c.quando === 'data' ? 'checked' : ''}><span><b>Escolher dia e hora</b>${an > 0 ? `Pede ${an} ${an === 1 ? 'dia' : 'dias'} de antecedência` : 'Encomenda'}</span></label></fieldset>${c.quando === 'data' ? (dias.length ? `<div class="g2"><label class="cp">Dia<select data-c="dia">${dias.map((d) => `<option value="${d}" ${d === c.dia ? 'selected' : ''}>${N[new Date(d + 'T12:00').getDay()]}, ${dm(d)}</option>`).join('')}</select></label><label class="cp">Hora<select data-c="hora">${hs.map((h) => `<option ${h === c.hora ? 'selected' : ''}>${h}</option>`).join('')}</select></label></div>` : '<p class="faixa av">Sem dias livres para encomenda.</p>') : ''}` : ''}
<div class="g2"><label class="cp">Seu nome<input data-c="nome" autocomplete="name" maxlength="60" value="${esc(c.nome)}"></label><label class="cp">Seu WhatsApp${MESA ? ' (opcional)' : ''}<input data-c="tel" type="tel" autocomplete="tel" maxlength="20" placeholder="(11) 99999-9999" value="${esc(c.tel)}"></label></div>
${c.tipo === 'entrega' ? `${raio ? `<div class="g2"><label class="cp">CEP da entrega<input data-c="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000" value="${esc(c.cep)}"></label><button class="btn sec p" style="align-self:end;min-height:50px" data-l="gps" ${buscando ? 'disabled' : ''}>${ic('pino', 18)}${buscando === 'gps' ? 'Procurando…' : 'Usar minha localização'}</button></div>${buscando === 'cep' ? '<p class="faixa">Procurando o endereço…</p>' : c.geo ? `<p class="faixa ${ond.ok ? '' : 'av'}">${ic(ond.ok ? 'pino' : 'alerta')}<span>${ond.ok ? `Fica a <b>${kmT(ond.km)}</b> da loja. Entrega: <b>${ond.taxa ? brl(ond.taxa) : 'grátis'}</b>` : ond.msg + (L.retirada?.on ? ' Você pode retirar no local.' : '')}</span></p>` : ''}<label class="cp">Bairro<input data-c="bairro" maxlength="60" value="${esc(c.bairro)}"></label>` : `<label class="cp">Bairro<select data-c="bairroId"><option value="">Escolha o bairro</option>${bs.map((x) => `<option value="${esc(x.id)}" ${x.id === c.bairroId ? 'selected' : ''}>${esc(x.nome)} (${x.taxa > 0 ? brl(x.taxa) : 'grátis'})</option>`).join('')}</select></label>`}<label class="cp">Rua e número<input data-c="end" autocomplete="street-address" maxlength="120" value="${esc(c.end)}"></label><label class="cp">Complemento ou referência (opcional)<input data-c="comp" maxlength="80" value="${esc(c.comp)}"></label>` : c.tipo === 'retirada' && L.retirada?.end ? `<p class="faixa">${ic('pino')}<span>Retire em: <b>${esc(L.retirada.end)}</b></span></p>` : ''}
<label class="cp">Observação do pedido (opcional)<input data-c="obs" maxlength="200" value="${esc(c.obs)}"></label>
${formas.length > 1 || c.pag !== 'pix' ? `<fieldset class="tipo"><legend>Como você quer pagar?</legend>${formas.map((f) => { const [a, b] = { online: a0 === 'mp' ? ['Cartão online', 'Agora, em página segura'] : ['Pix ou cartão online', 'Agora, em página segura'], caixa: ['No caixa', 'Quando terminar'], pix: ['Pix', 'Agora, pelo app do banco'], link: ['Cartão online', 'Agora, em página segura'], cartao: ['Cartão', noLocal + ', na maquininha'], dinheiro: ['Dinheiro', noLocal] }[f]; return `<label><input type="radio" name="pag" value="${f}" data-c="pag" ${c.pag === f ? 'checked' : ''}><span><b>${a}</b>${b}</span></label>`; }).join('')}</fieldset>${c.pag === 'cartao' && L.cartao.txt ? `<p class="nota">${esc(L.cartao.txt)}</p>` : ''}${c.pag === 'dinheiro' ? `<label class="cp">Precisa de troco para quanto? (opcional)<input data-c="troco" inputmode="decimal" maxlength="10" placeholder="Ex.: 50" value="${esc(c.troco || '')}"></label>` : ''}` : ''}
${(L.cupons || []).length ? (cupom ? `<p class="faixa">${ic('cupom')}<span style="flex:1">Cupom <b>${esc(cupom.codigo)}</b></span><button class="ib" data-l="tiracupom" aria-label="Tirar cupom">${ic('x', 18)}</button></p>` : `<div class="cupl"><label class="cp">Tem cupom?<input id="lcup" maxlength="20" autocapitalize="characters" autocomplete="off"></label><button class="btn sec" data-l="cupom">Aplicar</button></div>`) : ''}
<div class="tot"><span>Itens</span><b>${brl(t.sub)}</b></div>${c.tipo === 'entrega' ? `<div class="tot"><span>Entrega</span><b>${ond.ok ? (t.taxa ? brl(t.taxa) : 'Grátis') : ond.falta}</b></div>` : ''}${t.desc ? `<div class="tot"><span>Desconto</span><b>− ${brl(t.desc)}</b></div>` : ''}<div class="tot gr"><span>Total</span><b>${brl(t.total)}</b></div></div>
<div class="pe"><button class="btn" data-l="envia" ${vai ? '' : 'disabled'}>${ic({ pix: 'pix', link: 'cartao', online: 'cartao' }[c.pag] || 'ok')}${{ pix: 'Pagar com Pix', link: 'Pagar com cartão', online: 'Ir para o pagamento' }[c.pag] || 'Fazer pedido'}</button></div>`, 'largo');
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
  if (enviando) return; const c = D.cli, ond = onde(c), raio = porRaio(L.entrega), foco = (k, m) => { aviso(m, 3500); $(`#gaveta [data-c="${k}"]`)?.focus(); };
  if (c.nome.trim().length < 2) return foco('nome', 'Escreva seu nome.');
  if (dig(c.tel).length < 10 && !(MESA && !dig(c.tel))) return foco('tel', 'Escreva seu WhatsApp com DDD.');
  if (c.tipo === 'entrega') { if (buscando) return aviso('Espere só um instante, estamos achando o endereço.'); if (!ond.ok) return foco(ond.campo, ond.msg); if (c.end.trim().length < 5) return foco('end', 'Escreva a rua e o número.'); if (raio && !/\d|s\/?n/i.test(c.end.replace(/^[^,]*,/, ''))) return foco('end', 'Falta o número. Se não tiver, escreva s/n.'); if (raio && c.bairro.trim().length < 2) return foco('bairro', 'Escreva o bairro.'); const s = totais(sac).sub; if (s < (+L.entrega.minimo || 0)) return aviso(`A entrega é a partir de ${brl(L.entrega.minimo)}. Faltam ${brl(L.entrega.minimo - s)}.`, 4500); }
  if (c.pag === 'dinheiro' && num(c.troco) > 0 && num(c.troco) < totais(sac, ond.taxa || 0, cupom).total) return foco('troco', 'O valor para troco precisa ser maior que o total.');
  if (c.quando !== 'data' && !aberta(L).on) return aviso('A loja acabou de fechar. ' + aberta(L).msg + '.', 4000);
  if (Date.now() - (pega(':ult') || 0) < 15e3) return aviso('Aguarde alguns segundos para fazer outro pedido.');
  const t = totais(sac, ond.taxa || 0, cupom), pid = id(), agora = Date.now();
  const p = { ...(MESA ? { mesa: MESA } : {}), id: pid, uid: L.uid, slug, cod: pid.slice(0, 4).toUpperCase(), st: 'novo', nome: c.nome.trim(), tel: dig(c.tel), tipo: c.tipo, pag: c.pag, ...(c.pag === 'dinheiro' && num(c.troco) > t.total ? { troco: num(c.troco) } : {}), bairro: c.tipo !== 'entrega' ? '' : raio ? c.bairro.trim() : ond.b.nome, bairroId: ond.b?.id || '', ...(c.tipo === 'entrega' && raio ? { geo: `${c.por === 'gps' ? '' : '~'}${c.geo.lat},${c.geo.lng}`, km: ond.km } : {}), end: c.tipo === 'entrega' ? [c.end.trim(), c.comp.trim()].filter(Boolean).join(', ') : '', obs: c.obs.trim(), itens: sac.map((l) => clone({ id: l.id, nome: l.nome, qtd: l.qtd, unit: l.unit, ops: l.ops, obs: l.obs })), sub: t.sub, taxa: t.taxa, desc: t.desc, cupom: t.desc ? cupom.codigo : '', para: c.quando === 'data' ? `${c.dia} ${c.hora}` : '', total: t.total };
  enviando = true; const bt = $('#gaveta [data-l=envia]'); bt.disabled = true; bt.textContent = 'Enviando…';
  try {
    await B.pedir(L, p); cob = null; if (SERVICO_URL && !DEMO && !ehAuto(p)) fetch(SERVICO_URL + '/novo', { method: 'POST', keepalive: true, body: JSON.stringify({ id: pid }) }).catch(() => {}); guarda(':cli', { ...c, tipo: MESA ? 'entrega' : c.tipo, obs: '', quando: 'ja', dia: '', hora: '' }); cupom = null; guarda(':ult', agora); guarda(':p:' + pid, { ...p, criado: agora }); sac = []; guarda(':sac', sac);
    ped = { ...p, criado: agora }; fecha(); history.pushState({}, '', `/${slug}?p=${pid}`); acompanha(true); scrollTo(0, 0);
  } catch (e) { console.error(e); aviso(L.wpp ? 'Não foi possível enviar agora. Fale direto pelo WhatsApp.' : 'Não foi possível enviar agora. Tente de novo.', 5000); telaFechar(); } finally { enviando = false; }
}

/* ---------- Pix e acompanhamento ---------- */
let para;
// o pedido inteiro em texto, pronto para o cliente mandar no WhatsApp da loja
const NA_PORTA = NA_HORA;
function textoPedido(p, cod) {
  if (!p.itens) return `Oi! Fiz o pedido ${cod}.`;
  return [`*Pedido ${cod}*`, `${p.nome} · ${p.tel}`, p.para ? `Para ${dm(p.para)} às ${p.para.slice(11)}` : '', '',
    ...p.itens.map((l) => `${l.qtd}x ${l.nome}: ${brl(l.unit * l.qtd)}${l.ops?.length ? `\n   ${l.ops.map((o) => o.nome).join(', ')}` : ''}${l.obs ? `\n   Obs.: ${l.obs}` : ''}`), '',
    p.taxa ? `Entrega: ${brl(p.taxa)}` : '', p.desc ? `Desconto: ${brl(p.desc)}` : '', `*Total: ${brl(p.total)}*`,
    'Pagamento: ' + ({ cartao: 'cartão, ', dinheiro: 'dinheiro, ', link: 'cartão online', online: 'Pix ou cartão online', caixa: 'no caixa' }[p.pag] ?? 'Pix') + (NA_PORTA.includes(p.pag) && p.pag !== 'caixa' ? `na ${p.tipo === 'entrega' ? 'entrega' : 'retirada'}` : '') + (p.troco ? `. Troco para ${brl(p.troco)}` : ''),
    p.tipo === 'entrega' ? `Entregar em: ${p.end}, ${p.bairro}` : p.mesa ? `Mesa ${p.mesa}` : 'Vou retirar no local', p.obs ? `Obs.: ${p.obs}` : ''].filter((x, i, a) => x !== '' || (i && a[i - 1] !== '')).join('\n').replace(/\n{3,}/g, '\n\n');
}
function acompanha(novo) { para?.(); st = null; AV = { n: 0, txt: '' }; telaPedido(); para = B.status(ped.id, (s) => { st = s; telaPedido(); }); if (ped.total && ehAuto(ped)) cobra(novo); }
const servico = async (cam, o) => { const r = await fetch(SERVICO_URL + cam, { method: 'POST', body: JSON.stringify(o) }); if (!r.ok) throw new Error('serviço ' + r.status); return r.json(); };
// pede a cobrança ao serviço; se não der, o pedido segue com o Pix comum da loja
async function cobra(novo) { const id = ped.id; try { const r = await servico('/pagar', { id }); if (ped?.id !== id) return; cob = r; if (novo && r.url && /^https:\/\/([\w-]+\.)*(infinitepay\.io|mercadopago\.com\.br)\//.test(r.url)) { location.href = r.url; return; } } catch { if (ped?.id !== id) return; cob = { manual: true }; fetch(SERVICO_URL + '/novo', { method: 'POST', body: JSON.stringify({ id }) }).catch(() => {}); } telaPedido(); }
let vendo = false;
async function conferePago(x = {}, quieto) { if (vendo) return; vendo = true; try { const r = await servico('/pago', { id: ped.id, ...x }); if (r.pago) { cob = { ...cob, pago: true }; telaPedido(); } else if (!quieto) aviso('O pagamento ainda não apareceu. Espere um instante e tente de novo.', 4000); } catch { if (!quieto) aviso('Não foi possível conferir agora. Tente de novo.', 3500); } finally { vendo = false; } }
// a empresa devolve o cliente para cá com os números do pagamento
function voltaPago() { const q = new URLSearchParams(location.search), tns = q.get('transaction_nsu'), pid = q.get('payment_id'); if (!SERVICO_URL || (!tns && !/^\d+$/.test(pid || ''))) return; const x = tns ? { tns, slug: q.get('slug') || '' } : { pid }; history.replaceState({}, '', `/${slug}?p=${ped.id}`); conferePago(x, true); }
const avaliar = (p, s) => s !== 'fim' || !L.aval?.on || !p.itens ? '' : st?.av ? '<section class="cart"><h2>Obrigado pela avaliação!</h2><p class="sub">Ela ajuda a loja a melhorar.</p></section>' : `<section class="cart" id="aval"><h2>Como foi seu pedido?</h2><div class="estr" role="radiogroup" aria-label="Nota de 1 a 5">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${AV.n === n}" aria-label="${n} de 5" data-l="nota" data-i="${n}" class="${n <= AV.n ? 'on' : ''}">★</button>`).join('')}</div>${AV.n ? `<label class="cp">Quer contar mais? (opcional)<textarea id="avtxt" maxlength="300" rows="2">${esc(AV.txt)}</textarea></label><button class="btn" data-l="avalia">Enviar avaliação</button>` : ''}<p class="nota">Só a loja vê o seu comentário.</p></section>`;
function telaPedido() {
  const p = ped, s = st?.st || 'novo', pago = !!(st?.pago || cob?.pago), aut = p.total && ehAuto(p) && !cob?.manual, mesa = p.tipo === 'mesa', ret = p.tipo === 'retirada', cod = p.cod || st?.cod || '', car = NA_PORTA.includes(p.pag), din = p.pag === 'dinheiro', lnk = p.pag === 'link' && linkOk(L.linkpag?.url);
  const E = [['novo', 'Pedido recebido', pago ? 'Pagamento confirmado. A loja já vai começar.' : aut ? 'Assim que você pagar, confirmamos sozinho.' : car ? 'A loja vai confirmar seu pedido.' : `A loja confere o ${p.pag === 'link' ? 'pagamento' : 'Pix'} e avisa você.`], ['preparo', 'Em preparo', car ? 'A loja aceitou seu pedido.' : 'Pagamento confirmado.'], ['pronto', mesa ? 'Indo para a mesa' : ret ? 'Pronto para retirar' : 'Saiu para entrega', ret ? L.retirada?.end || '' : ''], ['fim', mesa ? 'Servido' : ret ? 'Retirado' : 'Entregue', '']], at = E.findIndex((x) => x[0] === s);
  const px = p.total ? pixCopia(L.pix || {}, p.total, cod) : '';
  const zap = (t) => L.wpp && !mesa ? `<a class="btn ${car ? '' : 'sec'}" href="${wa(L.wpp, textoPedido(p, cod))}" target="_blank" rel="noopener"><span class="wa p">${icWa(18)}</span>${t}</a><p class="nota">A mensagem abre pronta. É só tocar em enviar.</p>` : '';
  app().innerHTML = `<div class="loja ped"><header class="ltopo">${logo(48)}<div class="lnome"><h1>${esc(L.nome)}</h1><p>Pedido ${esc(cod)}${p.para ? ` para ${dm(p.para)} às ${esc(p.para.slice(11))}` : ''}</p></div></header>
${s === 'cancelado' ? `<div class="faixa er">${ic('alerta')}<span>Este pedido foi cancelado. ${L.wpp ? 'Fale com a loja pelo WhatsApp se precisar.' : ''}</span></div>` : ''}
<div class="pcols">${avaliar(p, s)}${s === 'novo' && p.total && pago ? `<section class="cart"><p class="faixa ok">${ic('ok')}<span><b>Pagamento confirmado</b></span></p><p class="vgr">${brl(p.total)}</p><p>A loja já recebeu seu pedido.</p></section>` : s === 'novo' && aut ? telaAuto(p) : s === 'novo' && p.total && car ? `<section class="cart"><p class="sub">Pague ${p.pag === 'caixa' ? 'no caixa, quando terminar' : `${din ? 'em dinheiro' : 'com cartão'} ${ret ? 'na retirada' : 'na entrega'}`}</p><p class="vgr">${brl(p.total)}</p><p>${p.pag === 'caixa' ? `Diga que é da mesa ${esc(p.mesa || '')}.` : din ? (p.troco ? `Troco para ${brl(p.troco)}: <b>${brl(p.troco - p.total)}</b>.` : 'Sem troco.') : (ret ? 'A maquininha está na loja.' : 'O entregador leva a maquininha.') + (L.cartao?.txt ? ' ' + esc(L.cartao.txt) : '')}</p>${zap('Enviar pedido pelo WhatsApp')}</section>` : s === 'novo' && p.total && p.pag === 'link' ? `<section class="cart"><p class="sub">Falta só o pagamento</p><p class="vgr">${brl(p.total)}</p>${lnk ? `<a class="btn" href="${esc(lnk)}" target="_blank" rel="noopener noreferrer">${ic('cartao')}Pagar com cartão</a><p class="nota">Abre a página de pagamento da loja, em <b>${esc(new URL(lnk).hostname)}</b>. Se ela pedir o valor, digite <b>${brl(p.total)}</b>.</p>` : '<p class="faixa av">Combine o pagamento com a loja pelo WhatsApp.</p>'}${zap('Enviar pedido e comprovante')}</section>` : s === 'novo' && p.total ? `<section class="cart"><p class="sub">Falta só o Pix</p><p class="vgr">${brl(p.total)}</p>${px ? `<div class="qr" role="img" aria-label="QR Code do Pix">${qrSvg(px)}</div><button class="btn" data-l="copia">${ic('copiar')}Copiar código Pix</button><p class="nota">No app do banco, escolha Pix copia e cola.${L.pix.nome ? ` Confira se o nome é <b>${esc(L.pix.nome)}</b>.` : ''}</p>` : '<p class="faixa av">Combine o pagamento com a loja pelo WhatsApp.</p>'}${zap('Enviar pedido e comprovante')}</section>` : ''}
<section class="cart"><h2>Acompanhe</h2><ol class="pas">${E.map((x, k) => `<li class="${s === 'cancelado' ? '' : k < at || (k === at && s === 'fim') ? 'ok' : k === at ? 'on' : ''}"><i>${k < at || (k === at && s === 'fim') ? ic('ok', 14, 3) : ''}</i><div><b>${x[1]}</b>${k === at && x[2] && s !== 'cancelado' ? `<span>${esc(x[2])}</span>` : ''}</div></li>`).join('')}</ol><p class="nota">Esta página se atualiza sozinha. Guarde o link.</p></section>
${p.itens ? `<section class="cart"><h2>O que você pediu</h2>${p.itens.map((l) => `<div class="sl"><div><b>${+l.qtd}x ${esc(l.nome)}</b>${l.ops?.length ? `<span>${l.ops.map((o) => esc(o.nome)).join(', ')}</span>` : ''}${l.obs ? `<span>${esc(l.obs)}</span>` : ''}</div><b>${brl(l.unit * l.qtd)}</b></div>`).join('')}${p.taxa ? `<div class="tot"><span>Entrega</span><b>${brl(p.taxa)}</b></div>` : ''}${p.desc ? `<div class="tot"><span>Desconto</span><b>− ${brl(p.desc)}</b></div>` : ''}<div class="tot gr"><span>Total</span><b>${brl(p.total)}</b></div></section>` : ''}</div>
<button class="btn sec" data-l="volta">Voltar para a loja</button></div>`;
}

function telaAuto(p) {
  const url = cob?.url || st?.url, qr = cob?.qr || st?.qr, topo = `<p class="sub">Falta só o pagamento</p><p class="vgr">${brl(p.total)}</p>`, ja = '<button class="btn sec" data-l="japaguei">Já paguei</button><p class="nota">Confirmamos sozinho em alguns segundos. Não precisa mandar comprovante.</p>';
  if (qr) return `<section class="cart">${topo}<div class="qr" role="img" aria-label="QR Code do Pix">${qrSvg(qr)}</div><button class="btn" data-l="copia">${ic('copiar')}Copiar código Pix</button>${ja}</section>`;
  if (url) return `<section class="cart">${topo}<a class="btn" href="${esc(url)}" rel="noopener">${ic('cartao')}Pagar agora</a>${ja}</section>`;
  return `<section class="cart">${topo}<p class="faixa">Preparando o pagamento…</p></section>`;
}

/* ---------- eventos ---------- */
function eventos() {
  document.addEventListener('click', (e) => {
    if (e.target.id === 'gaveta') return fecha();
    const ac = e.target.closest('[data-ac]'); if (ac) { acessoClique(ac); tema(L, true); telaAcesso(); return focaAcesso(ac); }
    const b = e.target.closest('[data-l]'); if (!b) return; if (b.dataset.l === 'acesso') return telaAcesso(); if (b.dataset.l === 'gps') return acha(D.cli, porGps, 'gps'); const a = b.dataset.l, i = b.dataset.i;
    if (a === 'item') { const it = L.itens.find((x) => x.id === i); if (!it || it.on === false) return aviso('Este item está esgotado hoje.'); D = { it, qtd: 1, obs: '', esc: {} }; return telaItem(); }
    if (a === 'cat') { const s = $$('.lsec').find((x) => x.dataset.cat === i); return s?.scrollIntoView({ behavior: acesso().calmo || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    if (a === 'fecha' && D?.it && D.cli) { D = { cli: D.cli }; return telaFechar(); }
    if (a === 'leva') { const it = L.itens.find((x) => x.id === i); if (!it) return; if (falta(it, {}) || grupoTam(it)) { passo = 'item'; D = { it, qtd: 1, obs: '', esc: {}, cli: D.cli }; return telaItem(); } sac.push({ id: it.id, nome: it.nome, qtd: 1, unit: unitario(it, []), ops: [], obs: '' }); guarda(':sac', sac); aviso('Adicionado à sacola'); return telaFechar(); }
    if (a === 'semmesa') { MESA = ''; try { sessionStorage.removeItem(K() + ':mesa'); } catch { /* sem memória */ } history.replaceState({}, '', '/' + slug); D.cli.tipo = 'entrega'; D = null; return telaFechar(); }
    if (a === 'nota') { AV.n = +i; telaPedido(); return $(`[data-l=nota][data-i="${i}"]`)?.focus(); }
    if (a === 'avalia') { b.disabled = true; return B.avaliar(L.uid, ped.id, { nota: AV.n, txt: AV.txt.trim().slice(0, 300), nome: ped.nome, tel: ped.tel || '', cod: ped.cod }).then(() => { st = { ...st, av: true }; telaPedido(); }).catch((e) => { console.error(e); b.disabled = false; aviso('Não foi possível enviar agora. Tente de novo.', 3500); }); }
    if (a === 'japaguei') return conferePago();
    if (a === 'fecha') { fecha(); return desenha(); }
    if (a === 'q+' || a === 'q-') { D.qtd = Math.min(50, Math.max(1, D.qtd + (a === 'q+' ? 1 : -1))); return telaItem(); }
    if (a === 'poe') {
      const f = falta(D.it, D.esc); if (f) { aviso(`Escolha em "${f.nome}" antes de adicionar.`, 3000); return $(`[data-g="${CSS.escape(f.id)}"]`)?.focus(); }
      const ops = opsDe(), n = { id: D.it.id, nome: D.it.nome, qtd: D.qtd, unit: unitario(D.it, ops), ops, obs: D.obs.trim() }, ig = sac.find((l) => l.id === n.id && l.obs === n.obs && JSON.stringify(l.ops) === JSON.stringify(n.ops));
      if (ig) ig.qtd = Math.min(50, ig.qtd + n.qtd); else sac.push(n); if (!PREVIA) guarda(':sac', sac); const cl = D.cli; fecha(); desenha(); aviso('Adicionado à sacola'); if (cl) { D = { cli: cl }; telaFechar(); } return;
    }
    if (a === 'mai' || a === 'men') { const l = sac[+i]; l.qtd = Math.min(50, l.qtd + (a === 'mai' ? 1 : -1)); if (l.qtd < 1) sac.splice(+i, 1); if (!PREVIA) guarda(':sac', sac); if (passo) { if (!sac.length) { fecha(); return desenha(); } return telaFechar(); } return desenha(); }
    if (a === 'sacola') { if (PREVIA) return aviso('Esta é só uma prévia.'); return telaFechar(); }
    if (a === 'cupom') return usaCupom();
    if (a === 'tiracupom') { cupom = null; return telaFechar(); }
    if (a === 'envia') return envia();
    if (a === 'copia') return copiar((!cob?.manual && ehAuto(ped) && (cob?.qr || st?.qr)) || pixCopia(L.pix, ped.total, ped.cod), 'Código Pix copiado');
    if (a === 'volta') { para?.(); ped = null; cob = null; history.pushState({}, '', casa()); desenha(); scrollTo(0, 0); }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'lbusca') { busca = t.value; $('#lista').innerHTML = lista(); return fotos(); }
    if (t.id === 'lobs') D.obs = t.value; if (t.id === 'avtxt') AV.txt = t.value;
    if (t.dataset.c && t.type !== 'radio') D.cli[t.dataset.c] = t.value;
    if (t.dataset.c === 'cep') { const n = dig(t.value).slice(0, 8), c = D.cli; c.cep = n.length > 5 ? n.slice(0, 5) + '-' + n.slice(5) : n; if (t.value !== c.cep) t.value = c.cep; if (n.length === 8 && c.cepOk !== n) { c.cepOk = n; acha(c, () => porCep(n), 'cep'); } else if (n.length < 8 && c.cepOk) { c.cepOk = ''; if (c.por === 'cep') c.geo = null; } }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.g) { const g = t.dataset.g, s = D.esc[g] || []; D.esc[g] = t.type === 'radio' ? [t.value] : t.checked ? [...s, t.value] : s.filter((x) => x !== t.value); const v = t.value; telaItem(); $$(`[data-g="${CSS.escape(g)}"]`).find((x) => x.value === v)?.focus({ preventScroll: true }); }
    if (['tipo', 'pag', 'bairroId', 'quando', 'dia', 'hora'].includes(t.dataset.c)) { D.cli[t.dataset.c] = t.value; const c = t.dataset.c, v = t.value; telaFechar(); ($$(`#gaveta [data-c="${c}"]`).find((x) => x.type !== 'radio' || x.value === v))?.focus({ preventScroll: true }); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#gaveta').hidden) { fecha(); desenha(); } });
  if (!PREVIA) addEventListener('popstate', () => { const p = new URLSearchParams(location.search).get('p'); para?.(); fecha(); if (p) { ped = pega(':p:' + p) || { id: p }; acompanha(); } else { ped = null; desenha(); } });
}
