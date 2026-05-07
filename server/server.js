import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import admin from 'firebase-admin';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(cors({ origin: (process.env.ALLOWED_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean), credentials: false }));
app.use('/api/', rateLimit({ windowMs: 60_000, max: 60 }));

const frontendUrl = process.env.FRONTEND_URL || process.env.PUBLIC_SITE_URL;
const required = ['MOYASAR_SECRET_KEY','BACKEND_URL','FIREBASE_DATABASE_URL','FIREBASE_SERVICE_ACCOUNT_JSON'];
for (const k of required) if (!process.env[k]) console.warn(`Missing env: ${k}`);
if (!frontendUrl) console.warn('Missing env: FRONTEND_URL (or PUBLIC_SITE_URL)');

function parseServiceAccount() {
  try {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}');
    if (typeof parsed.private_key === 'string') {
      // Render/ENV tools often store newlines as "\\n"; convert to real newlines.
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return parsed;
  } catch (err) {
    console.error('Invalid FIREBASE_SERVICE_ACCOUNT_JSON format. Ensure it is valid JSON.');
    throw err;
  }
}

const serviceAccount = parseServiceAccount();
admin.initializeApp({ credential: admin.credential.cert(serviceAccount), databaseURL: process.env.FIREBASE_DATABASE_URL });
const db = admin.database();

const CATEGORIES = [
  { id: 14, title: 'العملات', price: 5 }, { id: 15, title: 'العملات', price: 5 }, { id: 16, title: 'العملات', price: 5 },
  { id: 20, title: 'شخصيات 1', price: 5 }, { id: 21, title: 'شخصيات 2', price: 5 }, { id: 22, title: 'شخصيات 3', price: 5 }, { id: 23, title: 'شخصيات 4', price: 5 },
  { id: 24, title: 'أعلام الدول 1', price: 5 }, { id: 25, title: 'أعلام الدول 2', price: 5 }, { id: 26, title: 'أعلام الدول 3', price: 5 }, { id: 27, title: 'أعلام الدول 4', price: 5 },
  { id: 41, title: 'أفلام ومسلسلات 2', price: 5 }, { id: 42, title: 'أفلام ومسلسلات 3', price: 5 }, { id: 43, title: 'أفلام ومسلسلات 4', price: 5 }, { id: 44, title: 'أفلام ومسلسلات 1', price: 5 },
  { id: 45, title: 'أغاني 2', price: 5 }, { id: 46, title: 'أغاني 3', price: 5 }, { id: 47, title: 'أغاني 4', price: 5 }, { id: 48, title: 'أغاني 5', price: 5 }
];
const BUY_ALL_PRICE = Number(process.env.BUY_ALL_PRICE || 50);
const paidMap = new Map(CATEGORIES.map(c => [Number(c.id), c]));

function basicAuthHeader() { return 'Basic ' + Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString('base64'); }
async function verifyUser(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'يلزم تسجيل الدخول.' });
    req.user = await admin.auth().verifyIdToken(token);
    next();
  } catch { return res.status(401).json({ message: 'جلسة الدخول غير صالحة.' }); }
}
function sanitizeIds(ids){ return [...new Set((ids||[]).map(Number).filter(id => paidMap.has(id)))]; }
function buildOrder({ uid, type, categoryIds }) {
  if (type === 'all') return { type:'all', categoryIds:[], amount: BUY_ALL_PRICE, title:'شراء جميع فئات مسابقاتي' };
  const ids = sanitizeIds(categoryIds);
  if (!ids.length) throw new Error('السلة لا تحتوي على فئات مدفوعة صحيحة.');
  const amount = ids.reduce((sum,id)=>sum + paidMap.get(id).price, 0);
  return { type:'categories', categoryIds:ids, amount, title:`شراء ${ids.length} فئة من مسابقاتي` };
}

app.get('/health', (_,res)=>res.json({ ok:true }));

app.post('/api/create-invoice', verifyUser, async (req,res)=>{
  try {
    const order = buildOrder({ uid: req.user.uid, type: req.body.type, categoryIds: req.body.categoryIds });
    const orderRef = db.ref(`orders/${req.user.uid}`).push();
    const orderId = orderRef.key;
    await orderRef.set({ ...order, uid:req.user.uid, status:'created', createdAt:admin.database.ServerValue.TIMESTAMP });
    const invoicePayload = {
      amount: Math.round(order.amount * 100), currency:'SAR', description: order.title,
      callback_url: `${process.env.BACKEND_URL}/api/moyasar/invoice-callback`,
      success_url: `${frontendUrl}/success.html?order=${encodeURIComponent(orderId)}`,
      back_url: `${frontendUrl}/index.html`,
      metadata: { uid:req.user.uid, orderId, type:order.type, categoryIds: order.categoryIds.join(',') }
    };
    const moyasarRes = await fetch('https://api.moyasar.com/v1/invoices', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization: basicAuthHeader() }, body:JSON.stringify(invoicePayload) });
    const invoice = await moyasarRes.json();
    if (!moyasarRes.ok) { await orderRef.update({ status:'invoice_failed', gatewayError: invoice }); return res.status(400).json({ message:'تعذر إنشاء الفاتورة', details: invoice }); }
    await orderRef.update({ invoiceId:invoice.id, invoiceUrl:invoice.url, status:'invoice_created', updatedAt:admin.database.ServerValue.TIMESTAMP });
    res.status(201).json({ orderId, invoiceId:invoice.id, url:invoice.url });
  } catch (err) { res.status(400).json({ message: err.message || 'طلب غير صحيح' }); }
});

async function fetchInvoice(invoiceId) {
  const r = await fetch(`https://api.moyasar.com/v1/invoices/${invoiceId}`, { headers:{ Authorization: basicAuthHeader() } });
  if (!r.ok) throw new Error('تعذر التحقق من الفاتورة من Moyasar');
  return await r.json();
}

app.post('/api/moyasar/invoice-callback', async (req,res)=>{
  try {
    const invoiceBody = req.body;
    const invoiceId = invoiceBody.id || invoiceBody.invoice_id;
    if (!invoiceId) return res.status(400).json({ message:'missing invoice id' });
    const invoice = await fetchInvoice(invoiceId);
    if (invoice.status !== 'paid') return res.json({ ok:true, ignoredStatus:invoice.status });
    const meta = invoice.metadata || {};
    const { uid, orderId, type } = meta;
    if (!uid || !orderId) return res.status(400).json({ message:'missing metadata' });
    const orderSnap = await db.ref(`orders/${uid}/${orderId}`).get();
    if (!orderSnap.exists()) return res.status(404).json({ message:'order not found' });
    const order = orderSnap.val();
    const expectedHalalas = Math.round(Number(order.amount) * 100);
    if (Number(invoice.amount) !== expectedHalalas) return res.status(400).json({ message:'amount mismatch' });
    if (order.status === 'paid') return res.json({ ok:true, alreadyProcessed:true });
    const updates = {};
    updates[`orders/${uid}/${orderId}/status`] = 'paid';
    updates[`orders/${uid}/${orderId}/paidAt`] = admin.database.ServerValue.TIMESTAMP;
    updates[`orders/${uid}/${orderId}/invoiceStatus`] = invoice.status;
    updates[`orders/${uid}/${orderId}/gatewayInvoice`] = { id: invoice.id, amount: invoice.amount, status: invoice.status, amount_format: invoice.amount_format };
    if (type === 'all' || order.type === 'all') updates[`entitlements/${uid}/allAccess`] = true;
    else (order.categoryIds || []).forEach(id => updates[`entitlements/${uid}/categories/${id}`] = true);
    updates[`entitlements/${uid}/updatedAt`] = admin.database.ServerValue.TIMESTAMP;
    await db.ref().update(updates);
    res.json({ ok:true });
  } catch (err) { console.error(err); res.status(500).json({ message:'webhook error' }); }
});

app.get('/api/me/entitlements', verifyUser, async (req,res)=>{
  const snap = await db.ref(`entitlements/${req.user.uid}`).get();
  res.json(snap.val() || { allAccess:false, categories:{} });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Mosabaqaty backend running on ${port}`));
