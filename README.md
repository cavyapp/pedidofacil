# Pedido Fácil

Cardápio online, pedidos com Pix, receitas, custos e perdas. Um app da Cavy, em https://pedidofacil.cavyapp.com.br

Site estático, sem build. `/` é o painel do lojista e `/nome-da-loja` é a loja do cliente (o GitHub Pages entrega o `404.html`, cópia do `index.html`).

## Como está ligado

- **Firebase**: projeto `cavy-pedido-facil`, banco em São Paulo, login com Google. O `firestore.rules` é a cópia do que está publicado em Firestore > Regras.
- **Domínio**: `pedidofacil.cavyapp.com.br` está nos domínios autorizados do Firebase. No Cloudflare, o CNAME `pedidofacil` aponta para `cavyapp.github.io`, com a nuvem cinza (somente DNS).
- As chaves do `config.js` são públicas; quem protege os dados são as regras. Com `apiKey` vazia o app vira uma demonstração, com os dados só no navegador.

## Serviço no Cloudflare

O Worker `pedidofacil-pay` (`worker.js` e `wrangler.toml`) cuida da assinatura no Mercado Pago, do aviso de pedido com o app fechado e da cópia de segurança. Usa o KV `pedidofacil-kv` e roda todo dia às 4h10 de Brasília.

Segredos em Settings > Variables and secrets: `MP_TOKEN` (cobra a assinatura) e `FIREBASE_SA` (banco). Os preços ficam em `config.js` e em `worker.js`: mude nos dois.

**Pagamento dos pedidos**: cada loja liga a própria conta em Configurações > Pagamentos. A InfinitePay já funciona, com o nome de usuário e a API Key da loja. Para o Mercado Pago aparecer, faltam `MP_ID` e `MP_SECRET` (número e Client Secret da aplicação) e a URL de redirecionamento `https://pedidofacil-pay.cavy-suporte.workers.dev/loja/volta` na aplicação. A conta de cada loja fica no KV em `conta/{uid}`, cifrada com `FIREBASE_SA`: se trocar essa chave, as lojas precisam ligar de novo. Os avisos nunca são aceitos sem perguntar para a empresa, e `pagtos/` impede usar um pagamento em dois pedidos.

**Leituras**: a loja do cliente vem de uma cópia pública no Worker (`/c/{link}` por 1 minuto, `/f/...` para fotos). Se ela falhar, lê direto do Firestore. O painel usa sempre o banco.

**Equipe**: `equipe/{uid}_{email}` guarda quem o dono liberou e o papel (total, loja, garcom). As travas estão em `firestore.rules`. Quem é loja ou garçom usa só os dados públicos da loja e os pedidos. O estoque e o custo desses pedidos são acertados quando o dono abre o painel (`sembaixa`).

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

**Fotos das telas de exemplo**: Unsplash, licença livre para uso comercial.
