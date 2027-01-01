/* Regras de custo, preço, horário e total. Sem tela e sem banco, para poder testar. */
import { cent, dig, norm } from './util.js';

export const UN = { g: 1, kg: 1000, ml: 1, l: 1000, un: 1 };
export const FAM = { g: 'm', kg: 'm', ml: 'v', l: 'v', un: 'u' };
// quantidade usada, na unidade-base do insumo; NaN se as unidades não conversam
export function emBase(q, u, ins) {
  const a = q * UN[u];
  if (FAM[u] === FAM[ins.u]) return a;
  const e = ins.eq; if (!e || !(e.q > 0)) return NaN; // e: quanto pesa ou mede 1 unidade
  const b = e.q * UN[e.u];
  if (FAM[u] === 'u' && FAM[e.u] === FAM[ins.u]) return a * b;
  if (FAM[ins.u] === 'u' && FAM[e.u] === FAM[u]) return a / b;
  return NaN;
}
export const custoDe = (q, u, ins) => { const b = ins.qtd * UN[ins.u], x = emBase(q, u, ins); return b > 0 ? x * (ins.preco / b) : 0; };

export function custoReceita(r, insumos, receitas, hora = 0, vistos = []) {
  let ins = 0, erro = false;
  for (const it of r.itens || []) {
    let p = insumos.find((x) => x.id === it.ref);
    if (!p) {
      const s = receitas.find((x) => x.id === it.ref && x.base);
      if (!s || s.id === r.id || vistos.includes(s.id)) { erro = true; continue; }
      p = { qtd: s.rende, u: s.ru || 'g', preco: custoReceita(s, insumos, receitas, hora, [...vistos, r.id]).total };
    }
    const c = custoDe(+it.q || 0, it.u, p); if (isNaN(c)) erro = true; else ins += c;
  }
  const quebra = Math.min(90, Math.max(0, +r.quebra || 0)), comQuebra = ins / (1 - quebra / 100), tempo = ((+r.tempo || 0) / 60) * (+hora || 0), total = comQuebra + tempo + (+r.outros || 0);
  return { ins: comQuebra, tempo, total, un: r.rende > 0 ? total / r.rende : 0, erro };
}
export function custoItem(item, insumos, receitas, hora) {
  const r = item.receita && receitas.find((x) => x.id === item.receita);
  return r ? custoReceita(r, insumos, receitas, hora).un : +item.custo || 0;
}
// preço para sobrar `sobra`% depois do custo e das taxas de venda
export const precoPara = (custo, sobra, taxas = 0) => { const r = 1 - (sobra + taxas) / 100; return r > 0 ? cent(custo / r) : NaN; };
export const sobraDe = (preco, custo, taxas = 0) => preco > 0 ? ((preco * (1 - taxas / 100) - custo) / preco) * 100 : NaN;
export const arredonda = (v, modo) => !isFinite(v) || !modo ? v : modo === '90' ? cent(Math.ceil(v - 0.9 - 1e-9) + 0.9) : cent(Math.ceil(v / +modo - 1e-9) * +modo);

// o que uma receita (ou item) gasta de cada insumo, na unidade em que ele é comprado
export function gasto(receita, un, insumos, receitas, vistos = []) {
  const out = {}; if (!receita || !(receita.rende > 0)) return out;
  const f = un / receita.rende / (1 - Math.min(90, +receita.quebra || 0) / 100);
  for (const it of receita.itens || []) {
    const p = insumos.find((x) => x.id === it.ref);
    if (p) { const b = emBase((+it.q || 0) * f, it.u, p); if (!isNaN(b)) out[p.id] = (out[p.id] || 0) + b / UN[p.u]; continue; }
    const s = receitas.find((x) => x.id === it.ref && x.base);
    if (s && s.id !== receita.id && !vistos.includes(s.id)) {
      const b = emBase((+it.q || 0) * f, it.u, { u: s.ru || 'g' }); if (isNaN(b)) continue;
      const g = gasto(s, b / UN[s.ru || 'g'], insumos, receitas, [...vistos, receita.id]); for (const k in g) out[k] = (out[k] || 0) + g[k];
    }
  }
  return out;
}

/* estoque: cada mudança fica anotada no próprio cadastro (k: entrada, venda, perda, conta, volta); as vendas do mesmo dia viram uma linha só */
export const r3 = (v) => Math.round(v * 1000) / 1000;
export function mexeEst(x, k, q, d, t = Date.now()) {
  const est = Math.max(0, r3((+x.est || 0) + q)), real = k === 'conta' ? r3(q) : r3(est - (+x.est || 0)), m = [...(x.mov || [])], u = m.at(-1);
  if (u && u.k === k && u.d === d && (k === 'venda' || k === 'volta')) m[m.length - 1] = { ...u, q: r3(u.q + real), s: est, t }; else m.push({ d, t, k, q: real, s: est });
  return { ...x, est, mov: m.slice(-40) };
}
// quantos dias o que tem agora aguenta, pelo ritmo das últimas duas semanas; null quando ainda não dá para saber
export function duraDias(x, agora = Date.now()) {
  const v = (x.mov || []).filter((m) => m.k === 'venda' && m.t > agora - 14 * 864e5); if (v.length < 2 || !(x.est > 0)) return null;
  const dias = Math.max(1, Math.round((agora - v[0].t) / 864e5) + 1), g = -v.reduce((s, m) => s + m.q, 0); return g > 0 ? Math.floor(x.est / (g / dias)) : null;
}
// quantas unidades do item dá para fazer com os insumos que a loja controla
export function daPara(item, insumos, receitas) {
  const g = gasto(receitas.find((x) => x.id === item.receita), fatorBase(item), insumos, receitas); let n = Infinity, falta = '';
  for (const i of insumos) if (i.est != null && g[i.id] > 0) { const q = Math.floor(i.est / g[i.id] + 1e-9); if (q < n) { n = q; falta = i.nome; } }
  return n === Infinity ? null : { n, falta };
}

/* ---------- loja ---------- */
const min = (h) => { const [a, b] = String(h || '0:0').split(':').map(Number); return a * 60 + (b || 0); };
export function aberta(l, agora = new Date()) {
  if (l.pausada) return { on: false, msg: 'Fechada no momento' };
  const m = agora.getHours() * 60 + agora.getMinutes(), d = agora.getDay(), H = l.horario || {};
  const on = H[(d + 6) % 7]; // o turno de ontem pode passar da meia-noite
  if (on?.on && min(on.b) <= min(on.a) && m < min(on.b)) return { on: true, msg: 'até ' + on.b };
  const h = H[d];
  if (h?.on) { const a = min(h.a), b = min(h.b); if (m >= a && (b <= a || m < b)) return { on: true, msg: 'até ' + h.b }; if (m < a) return { on: false, msg: 'Abre hoje às ' + h.a }; }
  const N = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  for (let i = 1; i <= 7; i++) { const k = (d + i) % 7; if (H[k]?.on) return { on: false, msg: `Abre ${i === 1 ? 'amanhã' : N[k]} às ${H[k].a}` }; }
  return { on: false, msg: 'Fechada no momento' };
}
export function falta(item, esc) { // primeiro grupo que ainda não atende ao mínimo
  return (item.grupos || []).find((g) => { const n = (esc[g.id] || []).length; return n < Math.min(+g.min || 0, g.ops.filter((o) => o.on !== false).length); });
}
/* tamanhos: um grupo especial (tam). O preço do item é o do menor; cada tamanho guarda a diferença.
   fator diz quanto da receita o tamanho usa: 1 = a receita normal, 2 = o dobro. */
export const grupoTam = (i) => (i.grupos || []).find((g) => g.tam);
export const fatorDe = (o) => +o?.fator > 0 ? +o.fator : 1;
export const fatorBase = (i) => { const g = grupoTam(i); return g ? fatorDe(g.ops.find((o) => !(+o.preco > 0))) : 1; };
export const fatorPedido = (i, ops) => { const g = grupoTam(i); return g ? fatorDe(g.ops.find((o) => (ops || []).some((x) => x.g === g.id && x.o === o.id))) : 1; };
/* pagamento */
export const PAGS = { pix: 'Pix', credito: 'Cartão de crédito', debito: 'Cartão de débito', pixent: 'Pix ao receber', dinheiro: 'Dinheiro', caixa: 'No caixa', cartao: 'Cartão', link: 'Cartão pelo link', online: 'Pix ou cartão online' }; // os três últimos são de pedidos antigos
export const NA_HORA = ['credito', 'debito', 'pixent', 'dinheiro', 'caixa', 'cartao']; // paga na entrega, na retirada ou no caixa
export const FORMA = { credito: 'no cartão de crédito', debito: 'no cartão de débito', pixent: 'com Pix', dinheiro: 'em dinheiro', caixa: 'no caixa', cartao: 'no cartão' };
/* custos operacionais: contas do mês e equipe. 61% = encargos e provisões de quem paga INSS patronal (a tela explica a conta) */
export const ENCARGO = 61;
export const custoPessoa = (p) => cent((+p.sal || 0) * (1 + (+p.enc || 0) / 100) + (+p.ben || 0));
export function custoFixo(f) { const contas = cent((f?.l || []).reduce((s, x) => s + (+x.v || 0), 0)), equipe = cent((f?.eq || []).reduce((s, p) => s + custoPessoa(p), 0)); return { contas, equipe, total: cent(contas + equipe), dia: (contas + equipe) * 12 / 365 }; }
/* leve também: os itens marcados pela loja; sem nenhum marcado, os mais em conta das categorias que ainda não estão na sacola */
export function leveTambem(itens, sac, sub, antec = 0) {
  const tem = new Set(sac.map((l) => l.id)), cats = new Set(itens.filter((i) => tem.has(i.id)).map((i) => i.cat)), pode = itens.filter((i) => i.on !== false && !tem.has(i.id) && !(+i.antec > antec));
  if (itens.some((i) => i.sug)) return pode.filter((i) => i.sug).slice(0, 3);
  const vis = new Set(); return pode.filter((i) => !cats.has(i.cat) && +i.preco > 0 && i.preco <= Math.max(15, sub * 0.6)).sort((a, b) => a.preco - b.preco).filter((i) => !vis.has(i.cat) && vis.add(i.cat)).slice(0, 3);
}
export const linkOk = (u) => { try { const x = new URL(String(u || '').trim()); return x.protocol === 'https:' && x.hostname.includes('.') && !x.username ? x.href : ''; } catch { return ''; } };
export function unitario(item, ops) { return cent((+item.preco || 0) + ops.reduce((s, o) => s + (+o.preco || 0), 0)); }
export function desconto(c, sub, taxa) { // cupom: porcentagem, valor em reais ou entrega grátis
  if (!c || sub < (+c.min || 0)) return 0;
  return cent(c.tipo === 'frete' ? taxa : Math.min(sub, c.tipo === 'pct' ? sub * Math.min(100, +c.v || 0) / 100 : +c.v || 0));
}
export function totais(linhas, taxa = 0, cupom = null) { const sub = cent(linhas.reduce((s, l) => s + l.unit * l.qtd, 0)), desc = desconto(cupom, sub, taxa); return { sub, taxa: cent(taxa), desc, total: cent(sub + taxa - desc) }; }
const somaDia = (d, n) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// dias e horas em que dá para receber uma encomenda
export function horasDoDia(l, dia, agora = new Date()) {
  const h = (l.horario || {})[new Date(dia + 'T12:00').getDay()]; if (!h?.on) return [];
  const a = min(h.a), b = min(h.b) <= a ? 1440 : min(h.b), out = [], ja = iso(agora) === dia ? agora.getHours() * 60 + agora.getMinutes() + 60 : -1;
  for (let m = Math.ceil(a / 30) * 30; m <= Math.min(b, 1410); m += 30) if (m >= ja) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  return out;
}
export function diasEncomenda(l, antec, agora = new Date()) { const out = []; for (let i = antec; i <= Math.max(antec, +l.agendar?.dias || 30); i++) { const d = iso(somaDia(agora, i)); if (horasDoDia(l, d, agora).length) out.push(d); } return out; }
// o cliente monta o pedido no navegador dele; aqui o painel refaz a conta com o cardápio de verdade
/* entrega por distância: linha reta entre a loja e o cliente */
export const arr3 = (v) => Math.round(v * 1000) / 1000; // ~100 m, para não publicar o endereço exato de quem vende de casa
export function distKm(a, b) { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(x)) * 10) / 10; }
export const faixasOk = (e) => [...(e.modo === 'fixo' ? [e.fixo || {}] : e.faixas || [])].map((f) => ({ ate: +f.ate || 0, taxa: +f.taxa || 0 })).filter((f) => f.ate > 0).sort((a, b) => a.ate - b.ate);
export const porRaio = (e) => e?.modo === 'raio' || e?.modo === 'fixo'; // valor fixo é uma faixa só: a mesma taxa até o limite de distância
export function taxaRaio(e, geo) { if (!e.ponto || !geo) return null; const km = distKm({ lat: arr3(e.ponto.lat), lng: arr3(e.ponto.lng) }, geo), f = faixasOk(e), x = f.find((y) => km <= y.ate); return { km, dentro: !!x, taxa: x ? x.taxa : 0, max: f.at(-1)?.ate || 0 }; }
export const leGeo = (s) => { const [a, b] = String(s || '').replace('~', '').split(',').map(Number); return a && b ? { lat: a, lng: b } : null; };
export function confere(p, itens, cfg, cupons = []) {
  const prob = []; let sub = 0;
  for (const l of p.itens || []) {
    const it = itens.find((x) => x.id === l.id); if (!it) { prob.push(`${l.nome}: não está mais no cardápio`); continue; }
    const ops = (l.ops || []).map((o) => { const g = (it.grupos || []).find((x) => x.id === o.g), r = g?.ops.find((x) => x.id === o.o); if (!r) prob.push(`${o.nome}: opção não encontrada`); return r; }).filter(Boolean);
    sub += unitario(it, ops) * (Math.max(1, Math.floor(+l.qtd)) || 1);
  }
  let taxa = 0;
  if (p.tipo === 'entrega') { const g = leGeo(p.geo), b = (cfg.entrega.bairros || []).find((x) => x.id === p.bairroId); if (g && cfg.entrega.ponto) { const r = taxaRaio(cfg.entrega, g); taxa = r.taxa; if (!r.dentro) prob.push(`endereço a ${String(r.km).replace('.', ',')} km, fora da área de entrega`); } else if (b) taxa = +b.taxa || 0; else prob.push('o local da entrega não confere com a sua área'); }
  let cup = null;
  if (p.cupom) { cup = cupons.find((c) => c.on !== false && norm(c.codigo) === norm(p.cupom) && (!c.ate || c.ate >= iso(new Date(p.criado || Date.now())))); if (!cup) prob.push(`cupom ${p.cupom}: não vale mais ou não existe`); }
  const tot = cent(sub + taxa - desconto(cup, sub, taxa));
  return { total: tot, prob, ok: !prob.length && Math.abs(tot - p.total) < 0.01 };
}

/* ---------- Pix copia e cola (padrão EMV do Banco Central) ---------- */
const cpfOk = (v) => { if (v.length !== 11 || /^(\d)\1+$/.test(v)) return false; for (const t of [9, 10]) { let s = 0; for (let i = 0; i < t; i++) s += +v[i] * (t + 1 - i); if ((s * 10) % 11 % 10 !== +v[t]) return false; } return true; };
export const TIPOS_PIX = { cel: 'Celular', email: 'E-mail', cpf: 'CPF', cnpj: 'CNPJ', ale: 'Chave aleatória' };
export function chavePix(tipo, v) { // devolve a chave no formato do banco, ou '' se inválida
  v = String(v || '').trim(); const d = dig(v);
  if (tipo === 'cel') { const n = d.length > 11 && d.startsWith('55') ? d.slice(2) : d; return n.length === 11 || n.length === 10 ? '+55' + n : ''; }
  if (tipo === 'cpf') return cpfOk(d) ? d : '';
  if (tipo === 'cnpj') return d.length === 14 ? d : '';
  if (tipo === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 77 ? v.toLowerCase() : '';
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v.toLowerCase() : '';
}
const T = (i, v) => i + String(v.length).padStart(2, '0') + v;
export const crc16 = (s) => { let c = 0xffff; for (const ch of s) { c ^= ch.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); };
const limpo = (s, n) => norm(s).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim();
export function pixCopia({ tipo, chave, nome, cidade }, valor, txid = '***') {
  const k = chavePix(tipo, chave); if (!k) return '';
  const t = txid === '***' ? txid : String(txid).replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const s = T('00', '01') + T('26', T('00', 'br.gov.bcb.pix') + T('01', k)) + T('52', '0000') + T('53', '986') + (valor > 0 ? T('54', cent(valor).toFixed(2)) : '') + T('58', 'BR') + T('59', limpo(nome, 25) || 'LOJA') + T('60', limpo(cidade, 15) || 'BRASIL') + T('62', T('05', t)) + '6304';
  return s + crc16(s);
}
