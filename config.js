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
export const PLANOS = [
  { k: 'ass', n: 'Mensal, renova sozinho', v: 99.9, t: 'por mês', d: 'Cartão. Cancele quando quiser pelo Mercado Pago.' },
  { k: 'm1', n: '1 mês', v: 99.9, t: 'pagamento único', d: 'Pix ou cartão.' },
  { k: 'm3', n: '3 meses', v: 266.9, t: 'pagamento único', d: 'Economiza 11%.' },
  { k: 'm12', n: '12 meses', v: 999.9, t: 'pagamento único', d: 'Economiza 16%.' }
];

export const ADMIN_EMAIL = 'cavy.suporte@gmail.com';
export const TESTE_DIAS = 30;   // se mudar aqui, mude também em firestore.rules
export const VERSAO = '14';     // igual ao version.json; suba os dois a cada publicação
