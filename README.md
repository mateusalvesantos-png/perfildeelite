# Perfil de Elite

Site de venda com Stripe Checkout e liberacao automatica de conteudo apos pagamento confirmado.

Oferta atual:

```text
De R$ 197,00 por R$ 1,97
```

## Como rodar localmente

1. Instale as dependencias:

```bash
npm install
```

2. Copie `.env.example` para `.env` e preencha:

```bash
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
BASE_URL=http://localhost:3000
PORT=3000
PRODUCT_NAME=Perfil de Elite
PRODUCT_PRICE_BRL=1.97
```

3. Inicie o site:

```bash
npm start
```

4. Acesse:

```text
http://localhost:3000
```

## Como funciona o pagamento

- `checkout.html` chama `/api/create-checkout-session`.
- O servidor cria uma sessao segura na Stripe.
- A Stripe redireciona para `success.html` depois do pagamento.
- `success.html` chama `/api/verify-session`.
- Se o pagamento estiver confirmado, o servidor cria/libera um token de acesso.
- `acesso.html?token=...` lista os arquivos liberados.
- O webhook `/api/stripe-webhook` tambem registra compras pagas automaticamente.

## Onde colocar o conteudo pago

Coloque seus materiais dentro da pasta:

```text
private_content
```

O exemplo atual usa:

```text
private_content/perfil-de-elite.txt
```

Para trocar por um PDF, por exemplo:

1. Coloque `perfil-de-elite.pdf` dentro de `private_content`.
2. Abra `server.js`.
3. No endpoint `/api/access/:token`, troque:

```js
url: `/download/${purchase.token}/perfil-de-elite.txt`,
```

por:

```js
url: `/download/${purchase.token}/perfil-de-elite.pdf`,
```

## Configuracao na Stripe

No painel da Stripe:

1. Pegue a chave secreta em Developers > API keys.
2. Configure `STRIPE_SECRET_KEY` na Hostinger.
3. Crie um webhook em Developers > Webhooks.
4. A URL do webhook deve ser:

```text
https://SEU-DOMINIO.com/api/stripe-webhook
```

5. Selecione o evento:

```text
checkout.session.completed
```

6. Copie o Signing secret do webhook e configure como `STRIPE_WEBHOOK_SECRET`.

## Preparar para Hostinger

Este projeto precisa rodar como aplicacao Node.js, nao apenas como hospedagem estatica.

No painel da Hostinger:

1. Envie todos os arquivos do projeto para a pasta da aplicacao.
2. Crie uma aplicacao Node.js.
3. Selecione a versao Node.js 18 ou superior.
4. Configure o arquivo inicial como:

```text
server.js
```

5. Configure o comando de instalacao:

```bash
npm install
```

6. Configure o comando de inicializacao:

```bash
npm start
```

7. Adicione as variaveis de ambiente:

```text
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
BASE_URL=https://SEU-DOMINIO.com
PORT=3000
PRODUCT_NAME=Perfil de Elite
PRODUCT_PRICE_BRL=1.97
```

Use `sk_test_` para testes e `sk_live_` quando for vender de verdade.

## Checklist antes de hospedar

- Nunca suba o arquivo `.env`.
- Configure as variaveis de ambiente no painel da Hostinger.
- Use `BASE_URL` com o dominio final em HTTPS.
- Ative Cartao no Dashboard da Stripe.
- Ative Pix no Dashboard da Stripe se sua conta estiver habilitada para Pix.
- Configure o webhook `/api/stripe-webhook` na Stripe.
- Coloque o material final em `private_content`.
- Reinicie a aplicacao Node.js depois de alterar variaveis.

## Observacoes importantes

- Nao coloque sua `STRIPE_SECRET_KEY` dentro do HTML.
- Nao coloque o material pago em uma pasta publica.
- A pasta `private_content` e baixada apenas via rota protegida.
- O arquivo `data/purchases.json` guarda os acessos confirmados. Para alto volume de vendas, o ideal e trocar isso por banco de dados.
