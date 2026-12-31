# Pedido Fácil

Cardápio online, pedidos com Pix, receitas, custos e perdas. Um app da Cavy, em https://pedidofacil.cavyapp.com.br

Site estático, sem build. `/` é o painel do lojista e `/nome-da-loja` é a loja do cliente (o GitHub Pages entrega o `404.html`, cópia do `index.html`).

## Como está ligado

- **Firebase**: projeto `cavy-pedido-facil`, banco em São Paulo, login com Google. O `firestore.rules` é a cópia do que está publicado em Firestore > Regras.
- **Domínio**: `pedidofacil.cavyapp.com.br` está nos domínios autorizados do Firebase. No Cloudflare, o CNAME `pedidofacil` aponta para `cavyapp.github.io`, com a nuvem cinza (somente DNS).
- As chaves do `config.js` são públicas; quem protege os dados são as regras. Com `apiKey` vazia o app vira uma demonstração, com os dados só no navegador.

## Falta ligar: cobrança da assinatura

Publique o `worker.js` com o `wrangler.toml` (`npx wrangler deploy`) e cadastre os três segredos listados nele. No Mercado Pago, aponte o webhook para `https://SEU-WORKER/webhook`, com os eventos Pagamentos e Planos e assinaturas. Depois ponha o endereço do Worker em `PAGAMENTO_URL`, no `config.js`.

## Entrega por distância

O lojista marca a loja no mapa (`mapa-lib.js` é o Leaflet 1.9.4, licença BSD-2) e cria faixas de km e taxa. O cliente informa o CEP ou a localização; `lugar.js` consulta AwesomeAPI e BrasilAPI, gratuitas. O mapa usa o servidor público do OpenStreetMap, que é para uso leve: se houver muitas lojas, contrate um serviço de mapas e troque o endereço em `painel.js`.

## Página de venda

`venda.js` e `venda.css` são a apresentação para quem ainda não entrou. As imagens `tela-*.webp` são fotos do próprio app, com lojas de exemplo.

## Publicar uma mudança

Suba o número em `config.js` (`VERSAO`), `version.json` e `sw.js` (`C`). Se mexer no `index.html`, copie para o `404.html`.

## Limite grátis do Firebase

São 50 mil leituras e 20 mil gravações por dia. Para caber: cada cadastro é um documento só, pedidos encerrados ficam em um documento por dia, o que já passou é lido uma vez e as fotos vão em pacotes guardados no aparelho.

| Ação | Leituras |
|---|---|
| Cliente abre a loja | 1, mais 1 por pacote de fotos novo |
| Cliente faz e acompanha um pedido | cerca de 8 |
| Lojista abre o painel | cerca de 12, mais os pedidos em aberto |
