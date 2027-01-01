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
  { k: 'ass', n: 'Mensal, renova sozinho', v: 99.9, t: 'por mês', d: 'No cartão. Cancele quando quiser pelo Mercado Pago.' },
  { k: 'm1', n: '1 mês, sem renovar', v: 99.9, t: 'pagamento único', d: 'Pix ou cartão em 1x. Pague de novo só se quiser continuar.' }
];

export const ADMIN_EMAIL = 'cavy.suporte@gmail.com';
export const TESTE_DIAS = 30;   // se mudar aqui, mude também em firestore.rules
export const VERSAO = '23';     // igual ao version.json; suba os dois a cada publicação
