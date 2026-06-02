# Teste de pagamentos com Stripe

## 1. Confirmar modo de teste

No painel da Stripe, deixe o modo de teste ativo. Na imagem enviada, ele ja aparece ativo.

## 2. Colocar a chave secreta local

Abra o arquivo `.env` e troque:

```text
STRIPE_SECRET_KEY=cole_sua_chave_sk_test_aqui
```

pela sua chave secreta de teste da Stripe:

```text
STRIPE_SECRET_KEY=sk_test_...
```

Nao envie essa chave no chat e nao coloque no HTML.

## 3. Habilitar formas de pagamento

No Dashboard da Stripe:

1. Acesse Payments.
2. Abra as configuracoes de formas de pagamento.
3. Ative Cartao.
4. Se estiver disponivel para sua conta, ative Pix.

O backend foi configurado para usar as formas de pagamento definidas no Dashboard da Stripe.

## 4. Rodar localmente

```bash
npm start
```

Depois abra:

```text
http://localhost:3000
```

## 5. Cartao de teste aprovado

Use os dados oficiais de teste da Stripe:

```text
Numero: 4242 4242 4242 4242
Validade: qualquer data futura, exemplo 12/34
CVC: qualquer 3 digitos, exemplo 123
Nome/endereco: qualquer valor
```

## 6. Verificacao automatica

Depois do pagamento, a Stripe volta para `success.html`. Essa pagina chama `/api/verify-session`; se o pagamento estiver confirmado, o servidor grava a compra em `data/purchases.json` e libera o link `acesso.html?token=...`.

## 7. Webhook em producao

Na Hostinger, com dominio publicado, crie um webhook na Stripe:

```text
https://SEU-DOMINIO.com/api/stripe-webhook
```

Evento:

```text
checkout.session.completed
```

Copie o signing secret `whsec_...` para `STRIPE_WEBHOOK_SECRET` nas variaveis da Hostinger.

## 8. Produção e Pix

Para vender de verdade, use uma chave `sk_live_...` em `STRIPE_SECRET_KEY`.

O checkout usa os metodos de pagamento habilitados no Dashboard da Stripe. Se Cartao aparecer e Pix nao aparecer, o codigo ja esta correto; falta ativar ou liberar Pix na sua conta Stripe.

No Dashboard da Stripe, confira:

1. Payments > Payment methods.
2. Ative Pix para pagamentos em BRL.
3. Conclua a verificacao da empresa, se o painel solicitar.
4. Depois reinicie o servidor/site para testar uma nova sessao de checkout.

Enquanto Pix nao estiver habilitado, a API da Stripe pode retornar uma mensagem dizendo que `pix` e invalido e precisa ser ativado no Dashboard.
