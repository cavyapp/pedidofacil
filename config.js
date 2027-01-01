/* Configuração do Pedido Fácil. É só este arquivo que você precisa preencher. */

// Firebase Console > Configurações do projeto > Seus apps > Web.
// Enquanto apiKey estiver vazia, o app roda em modo demonstração, com os dados só neste navegador.
export const FIREBASE = {
  apiKey: 'AIzaSyC-k5Z5elshSSfLFBfsWWi2o_VBXSQRNqs',
  authDomain: 'cavy-pedido-facil.firebaseapp.com',
  projectId: 'cavy-pedido-facil',
  storageBucket: 'cavy-pedido-facil.firebasestorage.app',
  messagingSenderId: '346557666648',
  appId: '1:346557666648:web:1827d3a426872cf1fec12d'
};

// Serviço no Cloudflare: cobrança da assinatura, aviso de pedido e cópia de segurança. Vazio = desligado.
export const SERVICO_URL = 'https://pedidofacil-pay.cavy-suporte.workers.dev';

// O que aparece na tela de planos. O valor cobrado de verdade é o do worker.js: mude nos dois.
export const SEM_JUROS = false;   // só ligue depois de ativar as 12x sem juros na conta do Mercado Pago
const TODOS = [
  { k: 'ass', n: 'Mensal, renova sozinho', v: 99.9, t: 'por mês', d: 'Cartão. Cancele quando quiser pelo Mercado Pago.' },
  { k: 'm1', n: '1 mês', v: 99.9, t: 'pagamento único', d: 'Pix ou cartão em 1x.' },
  { k: 'm3', n: '3 meses', v: 279.9, t: SEM_JUROS ? 'ou 3x de R$ 93,30' : 'pagamento único', d: SEM_JUROS ? 'Pix ou cartão em até 3x sem juros. Economiza 7%.' : 'Pix ou cartão em 1x. Economiza 7%.' },
  { k: 'm12', n: '12 meses no Pix', v: 999.9, t: 'pagamento único', d: 'O menor preço. Economiza 16%.' },
  { k: 'm12c', n: '12 meses no cartão', v: 1078.8, x: '12x de R$ 89,90', t: 'sem juros', d: 'Total de R$ 1.078,80. Economiza 10%.' }
];
export const PLANOS = TODOS.filter((p) => p.k !== 'm12c' || SEM_JUROS), TESTE_12X = TODOS.find((p) => p.k === 'm12c');

export const ADMIN_EMAIL = 'cavy.suporte@gmail.com';
export const TESTE_DIAS = 30;   // se mudar aqui, mude também em firestore.rules
export const VERSAO = '20';     // igual ao version.json; suba os dois a cada publicação
