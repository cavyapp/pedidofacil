import { VERSAO } from './config.js';
import { $, slugOk, esc } from './util.js';
import { abrirDados } from './dados.js';

const q = new URLSearchParams(location.search);
const caminho = decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g, '').replace(/^(index|404)\.html$/, '').toLowerCase();
const slug = q.get('l') || caminho;
try {
  if (q.has('previa')) (await import('./loja.js')).previa();
  else {
    const naLoja = slug && slugOk(slug), banco = await abrirDados(!naLoja);
    if (naLoja) (await import('./loja.js')).abrir(banco, slug, q.get('p'));
    else (await import('./painel.js')).abrir(banco);
  }
} catch (e) {
  console.error(e);
  $('#app').innerHTML = `<div class="centro"><h1>Não foi possível abrir</h1><p class="sub">Confira sua internet e tente de novo.</p><button class="btn" id="denovo">Tentar de novo</button><p class="nota">${esc(e.code || e.message)}</p></div>`;
  $('#denovo').onclick = () => location.reload();
}
if ('serviceWorker' in navigator && !q.has('previa')) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
  // versão nova: recarrega quando a pessoa volta ao app e não está preenchendo nada
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !$('#gaveta').hidden) return;
    try { const { v } = await (await fetch('/version.json?' + Date.now(), { cache: 'no-store' })).json(); if (v && v !== VERSAO && sessionStorage.getItem('pf-v') !== v) { sessionStorage.setItem('pf-v', v); location.reload(); } } catch { /* sem internet */ }
  });
}
