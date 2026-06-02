const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

require('dotenv').config();

const express = require('express');
const Stripe = require('stripe');

const app = express();
const stripe = Stripe(process.env.STRIPE_SECRET_KEY || '');

const PORT = Number(process.env.PORT || 3000);
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const PRODUCT_NAME = process.env.PRODUCT_NAME || 'Perfil de Elite';
const PRODUCT_PRICE_BRL = Number(process.env.PRODUCT_PRICE_BRL || 1.97);

const DATA_DIR = path.join(__dirname, 'data');
const PRIVATE_CONTENT_DIR = path.join(__dirname, 'private_content');
const PURCHASES_FILE = path.join(DATA_DIR, 'purchases.json');

const COUPONS = {};

function hasStripeSecretKey() {
  return /^sk_(test|live)_/.test(process.env.STRIPE_SECRET_KEY || '');
}

function ensureStorage() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(PRIVATE_CONTENT_DIR, { recursive: true });

  if (!fs.existsSync(PURCHASES_FILE)) {
    fs.writeFileSync(PURCHASES_FILE, JSON.stringify({ purchases: [] }, null, 2));
  }
}

function readPurchases() {
  ensureStorage();
  return JSON.parse(fs.readFileSync(PURCHASES_FILE, 'utf8'));
}

function writePurchases(data) {
  ensureStorage();
  fs.writeFileSync(PURCHASES_FILE, JSON.stringify(data, null, 2));
}

function buildAccessToken() {
  return crypto.randomBytes(32).toString('hex');
}

function calculateAmount(couponCode) {
  const normalizedCoupon = String(couponCode || '').trim().toUpperCase();
  const discount = COUPONS[normalizedCoupon] || 0;
  const baseAmountInCents = Math.round(PRODUCT_PRICE_BRL * 100);
  const amountInCents = Math.max(100, Math.round(baseAmountInCents * (1 - discount / 100)));

  return {
    amountInCents,
    finalPrice: amountInCents / 100,
    coupon: discount > 0 ? normalizedCoupon : '',
    discount,
  };
}

function upsertPaidPurchase(session) {
  const purchasesData = readPurchases();
  const existing = purchasesData.purchases.find((purchase) => purchase.sessionId === session.id);
  const token = existing?.token || session.metadata?.accessToken || buildAccessToken();
  const email = session.customer_details?.email || session.customer_email || '';

  const purchase = {
    sessionId: session.id,
    paymentIntentId: session.payment_intent || '',
    email,
    name: session.customer_details?.name || '',
    amountTotal: session.amount_total,
    currency: session.currency,
    coupon: session.metadata?.coupon || '',
    token,
    status: session.payment_status,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (existing) {
    Object.assign(existing, purchase);
  } else {
    purchasesData.purchases.push(purchase);
  }

  writePurchases(purchasesData);
  return purchase;
}

function findPurchaseByToken(token) {
  const purchasesData = readPurchases();
  return purchasesData.purchases.find((purchase) => purchase.token === token && purchase.status === 'paid');
}

app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return res.status(500).send('STRIPE_WEBHOOK_SECRET nao configurado.');
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], webhookSecret);
  } catch (error) {
    return res.status(400).send(`Webhook invalido: ${error.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    if (session.payment_status === 'paid') {
      upsertPaidPurchase(session);
    }
  }

  res.json({ received: true });
});

app.use(express.json());
app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'JSON invalido na requisicao.' });
  }

  next(error);
});

const PUBLIC_PAGES = new Set([
  '/',
  '/index.html',
  '/checkout.html',
  '/success.html',
  '/cancel.html',
  '/acesso.html',
]);

app.get(Array.from(PUBLIC_PAGES), (req, res) => {
  const page = req.path === '/' ? 'index.html' : path.basename(req.path);
  res.sendFile(path.join(__dirname, page));
});

app.post('/api/create-checkout-session', async (req, res) => {
  if (!hasStripeSecretKey()) {
    return res.status(500).json({ error: 'STRIPE_SECRET_KEY precisa ser uma chave valida sk_test_... ou sk_live_... no .env.' });
  }

  const { email, coupon } = req.body || {};
  const price = calculateAmount(coupon);
  const accessToken = buildAccessToken();

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: email || undefined,
      success_url: `${BASE_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${BASE_URL}/cancel.html`,
      automatic_tax: { enabled: false },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'brl',
            unit_amount: price.amountInCents,
            product_data: {
              name: PRODUCT_NAME,
              description: 'Acesso vitalicio ao material Perfil de Elite.',
            },
          },
        },
      ],
      metadata: {
        product: 'perfil-de-elite',
        coupon: price.coupon,
        discount: String(price.discount),
        accessToken,
      },
    });

    res.json({ url: session.url });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/verify-session', async (req, res) => {
  const sessionId = String(req.query.session_id || '');

  if (!sessionId.startsWith('cs_')) {
    return res.status(400).json({ error: 'Sessao invalida.' });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== 'paid') {
      return res.status(402).json({ paid: false });
    }

    const purchase = upsertPaidPurchase(session);
    res.json({
      paid: true,
      email: purchase.email,
      accessUrl: `/acesso.html?token=${purchase.token}`,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/access/:token', (req, res) => {
  const purchase = findPurchaseByToken(req.params.token);

  if (!purchase) {
    return res.status(403).json({ error: 'Acesso nao encontrado ou pagamento nao confirmado.' });
  }

  res.json({
    email: purchase.email,
    files: [
      {
        name: 'Material Perfil de Elite',
        url: `/download/${purchase.token}/perfil-de-elite.txt`,
      },
    ],
  });
});

app.get('/download/:token/:file', (req, res) => {
  const purchase = findPurchaseByToken(req.params.token);

  if (!purchase) {
    return res.status(403).send('Acesso nao encontrado ou pagamento nao confirmado.');
  }

  const requestedFile = path.basename(req.params.file);
  const filePath = path.join(PRIVATE_CONTENT_DIR, requestedFile);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send('Arquivo ainda nao foi publicado.');
  }

  res.download(filePath);
});

ensureStorage();

app.listen(PORT, () => {
  console.log(`Perfil de Elite rodando em ${BASE_URL}`);
});
