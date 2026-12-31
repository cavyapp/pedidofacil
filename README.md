# Pedido Fácil

Cardápio online, pedidos com Pix, receitas, custos e perdas. Um app da Cavy, em https://pedidofacil.cavyapp.com.br

Site estático, sem build. `/` é o painel do lojista e `/nome-da-loja` é a loja do cliente (o GitHub Pages entrega o `404.html`, cópia do `index.html`).

## Como está ligado

- **Firebase**: projeto `cavy-pedido-facil`, banco em São Paulo, login com Google. O `firestore.rules` é a cópia do que está publicado em Firestore > Regras.
- **Domínio**: `pedidofacil.cavyapp.com.br` está nos domínios autorizados do Firebase. No Cloudflare, o CNAME `pedidofacil` aponta para `cavyapp.github.io`, com a nuvem cinza (somente DNS).
- As chaves do `config.js` são públicas; quem protege os dados são as regras. Com `apiKey` vazia o app vira uma demonstração, com os dados só no navegador.

## Serviço no Cloudflare

O Worker `pedidofacil-pay` (`worker.js` e `wrangler.toml`) cuida da assinatura no Mercado Pago, do aviso de pedido com o app fechado e da cópia de segurança. Usa o KV `pedidofacil-kv` e roda todo dia às 4h10 de Brasília.

Faltam dois segredos em Settings > Variables and secrets, tipo Secret: `MP_TOKEN` (Access Token de produção) e `FIREBASE_SA` (o .json inteiro da conta de serviço). Assim que forem colados, pagamento e cópia ligam sozinhos. Os preços ficam em `config.js` e em `worker.js`: mude nos dois.

**Cópia de segurança**: `b/AAAA-MM-DD/...` guarda os cadastros por 35 dias, `b/vendas/AAAA-MM-DD` guarda as vendas de cada dia e `b/fotos/...` guarda as fotos, uma vez por semana. O KV grátis tem 1 GB, o que dá para cerca de 100 lojas. No painel do administrador, em Contas, dá para copiar na hora, baixar e restaurar uma conta.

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
