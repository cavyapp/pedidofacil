export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const uid = () => id(8);
export const id = (n = 22) => { const a = '23456789abcdefghjkmnpqrstuvwxyz', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => a[x % a.length]).join(''); };
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const num = (v) => {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s); return isFinite(n) ? n : 0;
};
export const cent = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
export const brl = (v) => (isFinite(v) ? v : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
export const din = (v) => v ? (+v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) : '';
export const qt = (v) => (+v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
export const pct = (v) => (isFinite(v) ? v : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
const p2 = (n) => String(n).padStart(2, '0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const hm = (d) => { d = new Date(d); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const dm = (s) => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
export const diaMais = (n, base = new Date()) => { const d = new Date(base); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
export const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const dig = (s) => String(s || '').replace(/\D/g, '');
export const wa = (tel, msg = '') => { const t = dig(tel); return 'https://wa.me/' + (t.length <= 11 ? '55' + t : t) + (msg ? '?text=' + encodeURIComponent(msg) : ''); };
export async function hash(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join(''); }
export const imgOk = (u) => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(u || '')) ? u : '';
export const slugar = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');
const RESERVADOS = ['js', 'css', 'worker', 'testes', 'admin', 'painel', 'index', 'privacidade', 'termos', 'api', 'login', 'assets', 'pedido', 'pedidos', 'loja', 'cavy', 'www'];
export const slugOk = (s) => /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(s) && !RESERVADOS.includes(s);

/* ---------- cores ---------- */
export const hexOk = (h, p) => /^#[0-9a-f]{6}$/i.test(h || '') ? h : p;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const sobre = (h) => contraste('#ffffff', h) >= contraste('#1c1a2e', h) ? '#ffffff' : '#1c1a2e';
const legivel = (h, fundo, alvo) => { let c = h; for (let t = 0; contraste(c, fundo) < 4.6 && t < 1; t += 0.06) c = mix(h, alvo, t); return c; };
export const PALETAS = [['#7B4FD0', '#E0489E', 'Cavy'], ['#B4361C', '#E8862E', 'Brasa'], ['#1F6B4A', '#6BA539', 'Horta'], ['#1C4E8A', '#2F9BC4', 'Mar'], ['#8A1F3D', '#D4577A', 'Vinho'], ['#5A3A22', '#B07A45', 'Café'], ['#C0225F', '#F2849E', 'Doce'], ['#22242B', '#6A6F7D', 'Grafite'], ['#F2B52C', '#D9552B', 'Mostarda']];
export const FUNDOS = [['', 'Suave'], ['#FFFFFF', 'Branco'], ['#FBF3E6', 'Creme'], ['#FDE7EE', 'Rosa'], ['#EFE7FB', 'Lilás'], ['#E3F3EA', 'Menta'], ['#E2F0FA', 'Céu'], ['#FFE9C7', 'Mel'], ['#24262C', 'Grafite'], ['#17111F', 'Noite']];
export const LETRAS = { elegante: ['Elegante', "'Instrument Serif',Georgia,serif", 400, 1], moderna: ['Moderna', "'Inter Tight',system-ui,sans-serif", 800, 0.8], redonda: ['Divertida', "'Fredoka',system-ui,sans-serif", 600, 0.84], forte: ['Forte', "'Oswald',system-ui,sans-serif", 600, 0.84], manual: ['À mão', "'Caveat',cursive", 700, 1.08] };
export function tema(c, naLoja = false, raiz = document.documentElement, semPref = false) {
  const c1 = hexOk(c.cor1, PALETAS[0][0]), c2 = hexOk(c.cor2, PALETAS[0][1]);
  const p = semPref ? {} : acesso(), quer = p[naLoja ? 'temaLoja' : 'tema'] || (naLoja ? '' : 'claro'), fl = naLoja ? hexOk(c.fundo, '') : '';
  let fd = p.contraste ? '' : fl, esc_ = fl ? sobre(fl) === '#ffffff' : false;
  if (quer) { const e = quer === 'escuro' || (quer === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); if (e !== esc_) fd = ''; esc_ = e; } // quem está usando manda mais que a cor de fundo da loja
  const bg = fd || (esc_ ? mix('#121118', c1, 0.06) : mix('#f7f7f9', c1, 0.035)), card = fd ? (esc_ ? mix(fd, lum(fd) > 0.05 ? '#000000' : '#ffffff', lum(fd) > 0.05 ? 0.22 : 0.08) : mix(fd, '#ffffff', 0.72)) : esc_ ? mix('#1d1c24', c1, 0.06) : '#ffffff', tx = esc_ ? '#f2f0f7' : '#1c1a2e';
  // o branco ou o escuro precisa ser lido sobre a cor escolhida, qualquer que seja ela
  let ac = c1; const on = sobre(ac); for (let i = 0; contraste(ac, on) < 4.6 && i < 20; i++) ac = mix(ac, on === '#ffffff' ? '#000000' : '#ffffff', 0.05);
  let on2 = on; if (contraste(ac, bg) < 1.5) { ac = tx; on2 = bg; } // cor igual ao fundo: o botão usa a cor do texto para não sumir
  const L = LETRAS[c.letra] || LETRAS.elegante, ct = legivel(legivel(c1, card, tx), bg, tx);
  if (naLoja) { raiz.style.setProperty('--tit', L[1]); raiz.style.setProperty('--titw', L[2]); raiz.style.setProperty('--tits', L[3]); }
  const v = { '--c': ac, '--c2': c2, '--on': on2, '--ct': ct, '--bg': bg, '--card': card, '--tx': tx, '--mut': legivel(mix(tx, bg, esc_ ? 0.34 : 0.36), bg, tx), '--ln': mix(bg, tx, 0.11), '--ln2': mix(bg, tx, 0.24), '--soft': mix(card, c1, esc_ ? 0.24 : 0.1), '--lado': mix('#14121d', c1, 0.16), '--ok': esc_ ? '#4ade80' : '#15803d', '--okbg': esc_ ? '#12351f' : '#e4f5ea', '--av': esc_ ? '#fbbf24' : '#8a3b0a', '--avbg': esc_ ? '#3a2a10' : '#fdefd8', '--er': esc_ ? '#fb8c8c' : '#b91c1c', '--erbg': esc_ ? '#3b1717' : '#fde8e8' };
  if (p.contraste) { const b = esc_ ? '#000000' : '#ffffff', t = esc_ ? '#ffffff' : '#000000'; let k = c1; for (let i = 0; contraste(k, b) < 7 && i < 40; i++) k = mix(k, t, 0.06); Object.assign(v, { '--bg': b, '--card': b, '--tx': t, '--mut': t, '--ln': t, '--ln2': t, '--ct': k, '--c': k, '--on': b, '--soft': esc_ ? '#262626' : '#eeeeee', '--lado': '#000000', '--ok': esc_ ? '#7dff9f' : '#0b4f22', '--av': esc_ ? '#ffd75e' : '#5c2600', '--er': esc_ ? '#ffb3b3' : '#7f0000' }); }
  for (const k in v) raiz.style.setProperty(k, v[k]);
  raiz.style.setProperty('--z', (p.zoom || 100) / 100);
  if (p.zoom > 100) raiz.dataset.grande = '1'; else delete raiz.dataset.grande;
  for (const k of ['contraste', 'calmo', 'legivel']) if (p[k]) raiz.dataset[k] = '1'; else delete raiz.dataset[k];
  raiz.dataset.escuro = esc_ ? '1' : '0';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg);
}

/* ---------- ícones ---------- */
const P = {
  cupom: '<path d="M4 7h16v3.500a1.800 1.800 0 0 0 0 3.500V17H4v-3a1.800 1.800 0 0 0 0-3.500z"/><path d="M14 8v1.500M14 11.500v1.500M14 15v1.500"/>', agenda: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  casa: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', sacola: '<path d="M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1"/>', menu: '<path d="M5 6h14M5 12h14M5 18h9"/>', img: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="M4 18l6-5 4 3 3-2 4 3"/>',
  caixa: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9"/>', livro: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 9h6M9 13h6"/>', pct: '<path d="M18 6L6 18"/><circle cx="7.500" cy="7.500" r="2.500"/><circle cx="16.500" cy="16.500" r="2.500"/>', lixo: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
  graf: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>', gente: '<circle cx="9" cy="8" r="3.200"/><path d="M3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M16 5.300a3 3 0 0 1 0 5.600M18 14.500c1.900.9 3 2.900 3 5.500"/>', link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>', cor: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 8l7-1M12 13h9M12 18l6-1"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5"/>', lua: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  acesso: '<circle cx="12" cy="4.500" r="1.800"/><path d="M4 8.500l8 1.500 8-1.500M12 10v5M12 15l-3.500 6M12 15l3.500 6"/>', ajuste: '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.500"/><circle cx="9" cy="17" r="2.500"/>', balao: '<path d="M4 5h16v11H9l-5 4z"/>',
  cartao: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7"/>', dir: '<path d="M9 5l7 7-7 7"/>', esq: '<path d="M15 5l-7 7 7 7"/>', lapis: '<path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/>', busca: '<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>', copiar: '<rect x="9" y="9" width="11" height="11" rx="2.500"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>', envia: '<path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7"/>', alerta: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', relogio: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', pino: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>', pix: '<path d="M12 3l9 9-9 9-9-9zM8.500 12h7"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6"/>', imp: '<path d="M7 9V4h10v5M7 17H4v-8h16v8h-3M7 14h10v6H7z"/>', sair: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>', olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', pontos: '<circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/>', sino: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8M10 21h4"/>', cima: '<path d="M6 15l6-6 6 6"/>', baixo: '<path d="M6 9l6 6 6-6"/>', chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>', duplo: '<path d="M8 8h12v12H8zM4 16V4h12"/>'
};
export const ic = (n, s = 20, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
export const icWa = (s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.300-4A8 8 0 1 1 8.300 18.900z"/><path d="M9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.600-2-1.100-.9.800a5 5 0 0 1-1.700-1.700l.8-.9-1.100-2z" fill="currentColor" stroke="none"/></svg>`;
export const marca = (s = 40) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E0489E"/><stop offset="1" stop-color="#7B4FD0"/></linearGradient></defs><rect width="100" height="100" rx="24" fill="url(#mg)"/><path d="M27 26l5.750-7 5.750 7 5.750-7 5.750 7 5.750-7 5.750 7 5.750-7 5.750 7 3.500 51a6 6 0 0 1-6 6.500H29.500a6 6 0 0 1-6-6.500z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M63 38h9.800l2.700 39a6 6 0 0 1-6 6.500H59z" fill="#E6D8F8"/><path d="M26.200 38h47.600" stroke="#CDB6EE" stroke-width="3.500"/><circle cx="46" cy="60" r="13" fill="url(#mg)"/><path d="M39.800 60.300l4.400 4.400 8.200-8.800" fill="none" stroke="#fff" stroke-width="4.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- interface ---------- */
let tt;
export function aviso(m, ms = 2600) { const e = $('#aviso'); e.textContent = m; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, ms); }
export async function copiar(t, m = 'Copiado') {
  try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  aviso(m);
}
export function reduzir(file, w, h, { cortar = true, q = 0.8, png = false } = {}) {
  return new Promise((ok, erro) => {
    if (!/^image\//.test(file.type)) return erro(new Error('Escolha um arquivo de imagem.'));
    const im = new Image(), u = URL.createObjectURL(file);
    im.onerror = () => { URL.revokeObjectURL(u); erro(new Error('Não foi possível abrir essa imagem. Tente JPG ou PNG.')); };
    im.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      const e = cortar ? Math.max(w / im.width, h / im.height) : Math.min(1, w / im.width, h / im.height), dw = im.width * e, dh = im.height * e;
      c.width = cortar ? w : Math.max(1, Math.round(dw)); c.height = cortar ? h : Math.max(1, Math.round(dh));
      if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
      g.drawImage(im, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh); URL.revokeObjectURL(u);
      let d = png ? c.toDataURL('image/png') : c.toDataURL('image/webp', q); if (!png && !d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', q); // nem todo iPhone grava webp
      ok(d);
    };
    im.src = u;
  });
}

/* ---------- aparência e acessibilidade: vale só neste aparelho ---------- */
let AC = null;
export function acesso(m) { if (!AC) try { AC = JSON.parse(localStorage.getItem('pf-ac')) || {}; } catch { AC = {}; } if (m) { AC = { ...AC, ...m }; try { localStorage.setItem('pf-ac', JSON.stringify(AC)); } catch { /* vale até fechar */ } } return AC; }
export function acessoForm(naLoja) {
  const p = acesso(), t = naLoja ? 'temaLoja' : 'tema', seg = (n, k, l, v) => `<div class="cp" role="group" aria-label="${n}">${n}<div class="ch">${l.map(([a, b]) => `<button type="button" data-ac="${k}" data-acv="${a}" class="${v === a ? 'on' : ''}" aria-pressed="${v === a}">${b}</button>`).join('')}</div></div>`;
  const liga = (n, d, c) => `<div class="lin"><div><b>${n}</b><span>${d}</span></div><button type="button" class="swb" role="switch" aria-checked="${!!p[c]}" aria-label="${n}" data-ac="${c}"><span class="sw"></span></button></div>`;
  return `<div class="form">${seg('Tema', t, naLoja ? [['', 'Da loja'], ['claro', 'Claro'], ['escuro', 'Escuro']] : [['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao aparelho']], p[t] || (naLoja ? '' : 'claro'))}${seg('Tamanho da letra', 'zoom', [[100, 'Normal'], [115, 'Grande'], [130, 'Muito grande']], p.zoom || 100)}<div>${liga('Alto contraste', 'Cores fortes e contornos marcados.', 'contraste')}${liga('Letra mais fácil de ler', 'Letras simples e mais espaçadas.', 'legivel')}${liga('Menos movimento', 'Tira as animações.', 'calmo')}</div></div>`;
}
export function acessoClique(b) { const k = b.dataset.ac; acesso({ [k]: 'acv' in b.dataset ? (k === 'zoom' ? +b.dataset.acv : b.dataset.acv) : !acesso()[k] }); }
export const focaAcesso = (b) => [...document.querySelectorAll(`[data-ac="${b.dataset.ac}"]`)].find((x) => x.dataset.acv === b.dataset.acv)?.focus({ preventScroll: true });
/* janela aberta: o fundo sai do alcance do teclado e do leitor de tela, e o foco volta para onde estava */
let voltaFoco = null;
export function modal(on) { const a = $('#app'); if (on) { if (!a.inert) voltaFoco = document.activeElement; a.inert = true; document.body.classList.add('trava'); } else { a.inert = false; document.body.classList.remove('trava'); if (voltaFoco?.isConnected) voltaFoco.focus({ preventScroll: true }); voltaFoco = null; } }
