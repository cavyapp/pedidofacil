/* De CEP ou localização do aparelho para coordenadas. Serviços gratuitos, sem chave: AwesomeAPI e, se falhar, BrasilAPI. */
const limite = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const pega = async (u) => { const r = await fetch(u, { signal: limite(6000), referrerPolicy: 'no-referrer' }); if (r.status === 404 || r.status === 400) return { nao: true }; if (!r.ok) throw new Error('cep ' + r.status); return r.json(); };
const memo = {};
// devolve {rua,bairro,cidade,uf,lat,lng}; sem lat quando o CEP vale para a cidade toda
export async function porCep(cep) {
  if (memo[cep]) return memo[cep]; let achou = null, nao = 0;
  for (const f of [async () => { const j = await pega('https://cep.awesomeapi.com.br/json/' + cep); return j.nao ? j : { rua: j.address || '', bairro: j.district || '', cidade: j.city, uf: j.state, lat: +j.lat, lng: +j.lng }; }, async () => { const j = await pega('https://brasilapi.com.br/api/cep/v2/' + cep); return j.nao ? j : { rua: j.street || '', bairro: j.neighborhood || '', cidade: j.city, uf: j.state, lat: +j.location?.coordinates?.latitude, lng: +j.location?.coordinates?.longitude }; }]) {
    try { const x = await f(); if (x.nao) { nao++; continue; } if (!(x.lat && x.lng) || !x.rua) { x.lat = x.lng = 0; } if (!achou || (!achou.lat && x.lat)) achou = x; if (achou.lat) break; } catch { /* tenta o próximo */ }
  }
  if (!achou) throw new Error(nao === 2 ? 'CEP não encontrado. Confira os números.' : 'Não foi possível consultar o CEP agora. Use sua localização.');
  return memo[cep] = achou;
}
export const porGps = () => new Promise((ok, no) => { if (!navigator.geolocation) return no(new Error('Este aparelho não informa a localização.')); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), (e) => no(new Error(e.code === 1 ? 'A localização está bloqueada. Libere nas permissões do navegador ou use o CEP.' : 'Não foi possível achar sua localização. Tente pelo CEP.')), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }); });
