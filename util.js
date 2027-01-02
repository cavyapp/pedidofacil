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
export const PALETAS = [['#D9307F', '#F2849E', 'Rosa'], ['#7B4FD0', '#E0489E', 'Roxo'], ['#B4361C', '#E8862E', 'Brasa'], ['#1F6B4A', '#6BA539', 'Horta'], ['#1C4E8A', '#2F9BC4', 'Mar'], ['#8A1F3D', '#D4577A', 'Vinho'], ['#5A3A22', '#B07A45', 'Café'], ['#C0225F', '#F2849E', 'Doce'], ['#22242B', '#6A6F7D', 'Grafite'], ['#F2B52C', '#D9552B', 'Mostarda']];
export const FUNDOS = [['', 'Suave'], ['#FFFFFF', 'Branco'], ['#FBF3E6', 'Creme'], ['#FDE7EE', 'Rosa'], ['#EFE7FB', 'Lilás'], ['#E3F3EA', 'Menta'], ['#E2F0FA', 'Céu'], ['#FFE9C7', 'Mel'], ['#24262C', 'Grafite'], ['#17111F', 'Noite']];
export const LETRAS = { elegante: ['Elegante', "'Instrument Serif',Georgia,serif", 400, 1], moderna: ['Moderna', "'Inter Tight',system-ui,sans-serif", 800, 0.8], redonda: ['Divertida', "'Fredoka',system-ui,sans-serif", 600, 0.84], forte: ['Forte', "'Oswald',system-ui,sans-serif", 600, 0.84], manual: ['À mão', "'Caveat',cursive", 700, 1.08],
  classica: ['Clássica', "'Playfair Display',Georgia,serif", 700, 0.86], limpa: ['Limpa', "'Poppins',system-ui,sans-serif", 700, 0.78], fofa: ['Amigável', "'Baloo 2',system-ui,sans-serif", 700, 0.9], cartaz: ['Cartaz', "'Bebas Neue','Oswald',sans-serif", 400, 1], lanche: ['Lanchonete', "'Lobster',cursive", 400, 0.92], pincel: ['Pincel', "'Pacifico',cursive", 400, 0.76], marcante: ['Marcante', "'Abril Fatface',Georgia,serif", 400, 0.84], retro: ['Retrô', "'Righteous',system-ui,sans-serif", 400, 0.82], tradicional: ['Tradicional', "'Zilla Slab',Georgia,serif", 700, 0.88] };
// jeitos de mostrar os produtos: nome, explicação e um desenho de 48 x 36
const q = (x, y, w, h, r = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`, l = (x, y, w) => `<rect class="l" x="${x}" y="${y}" width="${w}" height="2.6" rx="1.3"/>`;
export const FORMATOS = {
  vitrine: ['Vitrine', 'Fotos grandes lado a lado', q(4, 3, 18, 22) + l(4, 28, 12) + q(26, 3, 18, 22) + l(26, 28, 12)], cartoes: ['Cartões', 'Cada item em sua caixa', `<rect class="b" x="4.500" y="3.500" width="18" height="29" rx="4"/><rect class="b" x="25.500" y="3.500" width="18" height="29" rx="4"/>` + q(7, 6, 13, 14, 2) + l(7, 24, 10) + q(28, 6, 13, 14, 2) + l(28, 24, 10)],
  mural: ['Mural', 'Nome em cima da foto', q(4, 3, 19, 30) + q(25, 3, 19, 30) + `<rect class="w" x="7" y="27" width="11" height="2.600" rx="1.300"/><rect class="w" x="28" y="27" width="11" height="2.600" rx="1.300"/>`], mosaico: ['Mosaico', 'O primeiro item em destaque', q(4, 3, 40, 16) + q(4, 21, 19, 12) + q(25, 21, 19, 12)],
  trilho: ['Trilho', 'Desliza para o lado', q(4, 5, 16, 20) + l(4, 28, 10) + q(23, 5, 16, 20) + l(23, 28, 10) + q(42, 5, 6, 20, 2)], redondo: ['Pratos', 'Fotos redondas no centro', '<circle cx="14" cy="13" r="9.500"/><circle cx="35" cy="13" r="9.500"/>' + l(8, 27, 12) + l(29, 27, 12)],
  revista: ['Revista', 'Uma foto por destaque', q(4, 3, 18, 14) + l(26, 7, 16) + l(26, 11, 10) + q(26, 20, 18, 14) + l(6, 24, 16) + l(6, 28, 10)], grande: ['Foto grande', 'Um item por linha', q(4, 3, 40, 21) + l(4, 27, 24) + l(4, 31, 14)],
  cardapio: ['Cardápio', 'Lista de restaurante', '<circle cx="9" cy="8" r="4.500"/><circle cx="9" cy="19" r="4.500"/><circle cx="9" cy="30" r="4.500"/>' + l(17, 7, 16) + l(38, 7, 6) + l(17, 18, 16) + l(38, 18, 6) + l(17, 29, 16) + l(38, 29, 6)], texto: ['Só texto', 'Sem fotos, abre rápido', l(4, 6, 24) + l(38, 6, 6) + l(4, 13, 18) + l(38, 13, 6) + l(4, 20, 26) + l(38, 20, 6) + l(4, 27, 16) + l(38, 27, 6)]
};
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
  pilha: '<path d="M4 13h7v7H4zM13 13h7v7h-7zM8.500 4h7v7h-7z"/>', carteira: '<path d="M4 7.500h14a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7.500L15 4v3.500M16 13.800h.01"/>',
  luz: '<path d="M9 18h6M10 21h4M8.500 14.500A6 6 0 1 1 15.500 14.500c-.7.6-1 1.200-1 2h-5c0-.8-.3-1.400-1-2z"/>', estrela: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
  caixa: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9"/>', livro: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 9h6M9 13h6"/>', pct: '<path d="M18 6L6 18"/><circle cx="7.500" cy="7.500" r="2.500"/><circle cx="16.500" cy="16.500" r="2.500"/>', lixo: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
  graf: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>', gente: '<circle cx="9" cy="8" r="3.200"/><path d="M3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M16 5.300a3 3 0 0 1 0 5.600M18 14.500c1.900.9 3 2.900 3 5.500"/>', link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>', cor: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 8l7-1M12 13h9M12 18l6-1"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5"/>', lua: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  acesso: '<circle cx="12" cy="4.500" r="1.800"/><path d="M4 8.500l8 1.500 8-1.500M12 10v5M12 15l-3.500 6M12 15l3.500 6"/>', ajuste: '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.500"/><circle cx="9" cy="17" r="2.500"/>', balao: '<path d="M4 5h16v11H9l-5 4z"/>',
  cartao: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7"/>', dir: '<path d="M9 5l7 7-7 7"/>', esq: '<path d="M15 5l-7 7 7 7"/>', lapis: '<path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/>', busca: '<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>', copiar: '<rect x="9" y="9" width="11" height="11" rx="2.500"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>', envia: '<path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7"/>', alerta: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', relogio: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', pino: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>', pix: '<path d="M12 3l9 9-9 9-9-9zM8.500 12h7"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6"/>', imp: '<path d="M7 9V4h10v5M7 17H4v-8h16v8h-3M7 14h10v6H7z"/>', sair: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>', olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', pontos: '<circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/>', sino: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8M10 21h4"/>', cima: '<path d="M6 15l6-6 6 6"/>', baixo: '<path d="M6 9l6 6 6-6"/>', chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>', duplo: '<path d="M8 8h12v12H8zM4 16V4h12"/>'
};
export const ic = (n, s = 20, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
export const icWa = (s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.300-4A8 8 0 1 1 8.300 18.900z"/><path d="M9 9.500c0 3 2.500 5.500 5.500 5.500l1-1.600-2-1.100-.9.800a5 5 0 0 1-1.700-1.700l.8-.9-1.100-2z" fill="currentColor" stroke="none"/></svg>`;
export const SITE = 'https://www.cavyapp.com.br/pedidofacil'; // página de divulgação no site da Cavy
export const marca = (s = 40) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="mg" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#D9307F"/><stop offset=".5" stop-color="#D9307F"/><stop offset="1" stop-color="#D9307F"/></linearGradient><linearGradient id="mv" gradientUnits="userSpaceOnUse" x1="28" y1="48" x2="58" y2="74"><stop offset="0" stop-color="#D9307F"/><stop offset="1" stop-color="#D9307F"/></linearGradient></defs><rect width="100" height="100" rx="23" fill="url(#mg)"/><g transform="translate(50 50) scale(1.02) translate(-51 -50.5)"><path fill="#FFC4DF" d="M64.99 19.26A0.6 0.6 0 0 1 65.2 18.83L68.26 16.2A1.8 1.8 0 0 1 71.2 17.22L81.86 70.78A5 5 0 0 1 79.8 75.87L64.1 86.7A0.8 0.8 0 0 1 62.85 86.02Z"/><path fill="#F7A6CB" d="M70.61 21.39A0.5 0.5 0 0 1 71.6 21.27L80.09 62.14A0.8 0.8 0 0 1 78.7 62.83L72.18 55.43A1.6 1.6 0 0 1 71.78 54.43Z"/><path fill="#fff" d="M25.91 22.82A1 1 0 0 1 26.83 21.94L64.89 19.08A1 1 0 0 1 65.96 20.12L63.63 86.6A0.8 0.8 0 0 1 62.71 87.36L24.21 81.25A5 5 0 0 1 20.03 75.76Z"/><path fill="#FFC4DF" d="M25.300 28.300L65.700 25.500L65.500 30.400Q46 31 24.700 33.900Z"/><path fill="#fff" d="M25.93 28.38A2.6 2.6 0 0 1 23.2 25.31L24.33 19.19A3.4 3.4 0 0 1 27.43 16.41L66.52 13.62A2.4 2.4 0 0 1 69.05 16.44L67.76 23.6A2.6 2.6 0 0 1 65.38 25.74Z"/><path fill="url(#mv)" d="M26.58 58.92L31.31 65.32Q41.3 78.83 50.4 64.71L61.01 48.24A5.25 5.25 0 0 0 52.19 42.56L41.57 59.02Q40.7 60.37 39.75 59.08L35.02 52.68A5.25 5.25 0 0 0 26.58 58.92Z"/></g></svg>`;
export const marcaNome = (h = 26) => `<svg height="${h}" viewBox="0 0 152.47 32" role="img" aria-label="Pedido Fácil"><defs><linearGradient id="mn" gradientUnits="userSpaceOnUse" x1="94.5" y1="0" x2="151.47" y2="0"><stop offset="0" stop-color="#D9307F"/><stop offset="1" stop-color="#D9307F"/></linearGradient></defs><path fill="currentColor" d="M10.02 24.3Q8.55 24.3 7.32 23.73Q6.09 23.16 5.31 22.16Q4.53 21.15 4.41 19.86V13.71Q4.53 12.42 5.31 11.37Q6.09 10.32 7.32 9.72Q8.55 9.12 10.02 9.12Q12.09 9.12 13.7 10.11Q15.3 11.1 16.21 12.81Q17.13 14.52 17.13 16.71Q17.13 18.9 16.21 20.61Q15.3 22.32 13.7 23.31Q12.09 24.3 10.02 24.3ZM1.62 30.15V9.42H6.21V13.17L5.46 16.71L6.15 20.25V30.15ZM9.18 20.16Q10.17 20.16 10.9 19.71Q11.64 19.26 12.06 18.48Q12.48 17.7 12.48 16.71Q12.48 15.69 12.06 14.91Q11.64 14.13 10.9 13.7Q10.17 13.26 9.21 13.26Q8.25 13.26 7.51 13.7Q6.78 14.13 6.36 14.91Q5.94 15.69 5.94 16.71Q5.94 17.7 6.34 18.48Q6.75 19.26 7.5 19.71Q8.25 20.16 9.18 20.16ZM25.77 24.33Q23.4 24.33 21.55 23.35Q19.71 22.38 18.66 20.64Q17.61 18.9 17.61 16.71Q17.61 14.52 18.64 12.79Q19.68 11.07 21.45 10.08Q23.22 9.09 25.44 9.09Q27.6 9.09 29.25 10.02Q30.9 10.95 31.84 12.6Q32.79 14.25 32.79 16.38Q32.79 16.77 32.75 17.2Q32.7 17.64 32.58 18.21L20.01 18.24V15.09L30.63 15.06L28.65 16.38Q28.62 15.12 28.26 14.3Q27.9 13.47 27.2 13.04Q26.49 12.6 25.47 12.6Q24.39 12.6 23.59 13.09Q22.8 13.59 22.36 14.49Q21.93 15.39 21.93 16.68Q21.93 17.97 22.39 18.88Q22.86 19.8 23.71 20.3Q24.57 20.79 25.74 20.79Q26.82 20.79 27.69 20.41Q28.56 20.04 29.22 19.29L31.74 21.81Q30.66 23.07 29.13 23.7Q27.6 24.33 25.77 24.33ZM40.32 24.3Q38.25 24.3 36.64 23.31Q35.04 22.32 34.12 20.61Q33.21 18.9 33.21 16.71Q33.21 14.52 34.12 12.81Q35.04 11.1 36.64 10.11Q38.25 9.12 40.32 9.12Q41.82 9.12 43.03 9.69Q44.25 10.26 45.04 11.27Q45.84 12.27 45.93 13.56V19.71Q45.84 21 45.06 22.04Q44.28 23.07 43.05 23.69Q41.82 24.3 40.32 24.3ZM41.13 20.16Q42.12 20.16 42.84 19.73Q43.56 19.29 43.98 18.51Q44.4 17.73 44.4 16.71Q44.4 15.69 43.99 14.93Q43.59 14.16 42.85 13.71Q42.12 13.26 41.16 13.26Q40.2 13.26 39.46 13.71Q38.73 14.16 38.29 14.94Q37.86 15.72 37.86 16.71Q37.86 17.7 38.28 18.48Q38.7 19.26 39.45 19.71Q40.2 20.16 41.13 20.16ZM48.72 24H44.22V20.07L44.91 16.53L44.13 12.99V2.22H48.72ZM51.06 24V9.42H55.65V24ZM53.37 7.41Q52.29 7.41 51.58 6.68Q50.88 5.94 50.88 4.89Q50.88 3.81 51.58 3.09Q52.29 2.37 53.37 2.37Q54.45 2.37 55.14 3.09Q55.83 3.81 55.83 4.89Q55.83 5.94 55.14 6.68Q54.45 7.41 53.37 7.41ZM64.2 24.3Q62.13 24.3 60.52 23.31Q58.92 22.32 58 20.61Q57.09 18.9 57.09 16.71Q57.09 14.52 58 12.81Q58.92 11.1 60.52 10.11Q62.13 9.12 64.2 9.12Q65.7 9.12 66.91 9.69Q68.13 10.26 68.92 11.27Q69.72 12.27 69.81 13.56V19.71Q69.72 21 68.94 22.04Q68.16 23.07 66.93 23.69Q65.7 24.3 64.2 24.3ZM65.01 20.16Q66 20.16 66.72 19.73Q67.44 19.29 67.86 18.51Q68.28 17.73 68.28 16.71Q68.28 15.69 67.88 14.93Q67.47 14.16 66.73 13.71Q66 13.26 65.04 13.26Q64.08 13.26 63.34 13.71Q62.61 14.16 62.17 14.94Q61.74 15.72 61.74 16.71Q61.74 17.7 62.16 18.48Q62.58 19.26 63.33 19.71Q64.08 20.16 65.01 20.16ZM72.6 24H68.1V20.07L68.79 16.53L68.01 12.99V2.22H72.6ZM81.96 24.33Q79.71 24.33 77.89 23.32Q76.08 22.32 75.03 20.58Q73.98 18.84 73.98 16.68Q73.98 14.52 75.03 12.81Q76.08 11.1 77.88 10.09Q79.68 9.09 81.96 9.09Q84.24 9.09 86.04 10.08Q87.84 11.07 88.89 12.79Q89.94 14.52 89.94 16.68Q89.94 18.84 88.89 20.58Q87.84 22.32 86.04 23.32Q84.24 24.33 81.96 24.33ZM81.96 20.16Q82.95 20.16 83.7 19.73Q84.45 19.29 84.85 18.49Q85.26 17.7 85.26 16.68Q85.26 15.66 84.84 14.89Q84.42 14.13 83.68 13.7Q82.95 13.26 81.96 13.26Q81 13.26 80.25 13.7Q79.5 14.13 79.08 14.91Q78.66 15.69 78.66 16.71Q78.66 17.7 79.08 18.49Q79.5 19.29 80.25 19.73Q81 20.16 81.96 20.16Z"/><path fill="url(#mn)" d="M97.98 24V8.16Q97.98 6.39 98.77 4.96Q99.57 3.54 101.01 2.71Q102.45 1.89 104.43 1.89Q105.93 1.89 107.05 2.39Q108.18 2.88 109.02 3.75L106.14 6.63Q105.84 6.33 105.46 6.17Q105.09 6 104.58 6Q103.65 6 103.11 6.54Q102.57 7.08 102.57 8.01V24ZM94.77 13.32V9.42H106.77V13.32ZM114.39 24.3Q112.38 24.3 110.8 23.31Q109.23 22.32 108.31 20.61Q107.4 18.9 107.4 16.71Q107.4 14.52 108.31 12.81Q109.23 11.1 110.8 10.11Q112.38 9.12 114.39 9.12Q115.86 9.12 117.04 9.69Q118.23 10.26 118.98 11.27Q119.73 12.27 119.82 13.56V19.86Q119.73 21.15 118.99 22.16Q118.26 23.16 117.06 23.73Q115.86 24.3 114.39 24.3ZM115.32 20.16Q116.79 20.16 117.69 19.19Q118.59 18.21 118.59 16.71Q118.59 15.69 118.18 14.91Q117.78 14.13 117.04 13.7Q116.31 13.26 115.35 13.26Q114.39 13.26 113.65 13.7Q112.92 14.13 112.48 14.91Q112.05 15.69 112.05 16.71Q112.05 17.7 112.47 18.48Q112.89 19.26 113.64 19.71Q114.39 20.16 115.32 20.16ZM118.41 24V20.07L119.1 16.53L118.41 12.99V9.42H122.91V24ZM113.61 7.77 112.11 5.58 116.88 1.11 119.4 4.65ZM132.3 24.33Q130.05 24.33 128.22 23.34Q126.39 22.35 125.34 20.61Q124.29 18.87 124.29 16.71Q124.29 14.52 125.35 12.79Q126.42 11.07 128.25 10.08Q130.08 9.09 132.36 9.09Q134.07 9.09 135.5 9.68Q136.92 10.26 138.03 11.43L135.09 14.37Q134.58 13.8 133.9 13.53Q133.23 13.26 132.36 13.26Q131.37 13.26 130.6 13.7Q129.84 14.13 129.4 14.89Q128.97 15.66 128.97 16.68Q128.97 17.7 129.4 18.48Q129.84 19.26 130.62 19.71Q131.4 20.16 132.36 20.16Q133.26 20.16 133.96 19.84Q134.67 19.53 135.18 18.96L138.09 21.9Q136.95 23.1 135.51 23.71Q134.07 24.33 132.3 24.33ZM139.23 24V9.42H143.82V24ZM141.54 7.41Q140.46 7.41 139.75 6.68Q139.05 5.94 139.05 4.89Q139.05 3.81 139.75 3.09Q140.46 2.37 141.54 2.37Q142.62 2.37 143.31 3.09Q144 3.81 144 4.89Q144 5.94 143.31 6.68Q142.62 7.41 141.54 7.41ZM146.16 24V2.22H150.75V24Z"/></svg>`;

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
