/** Seed đánh giá + điểm sao cho các sản phẩm chưa có review, rồi tính lại điểm từ dữ liệu thật. */
import fs from 'node:fs';
import path from 'node:path';

const PROJECT = 'multiplatformproject';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const SEED = 'seed-review-v1';

const firebaseConfig = path.join(process.env.USERPROFILE, '.config', 'configstore', 'firebase-tools.json');
if (!fs.existsSync(firebaseConfig)) throw new Error('Chạy npx firebase-tools login trước.');
const refreshToken = JSON.parse(fs.readFileSync(firebaseConfig, 'utf8'))?.tokens?.refresh_token;
if (!refreshToken) throw new Error('Firebase CLI chưa có refresh token.');

const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
    client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
  }),
});
const tokenBody = await tokenRes.json();
if (!tokenRes.ok) throw new Error(`Auth: ${tokenBody.error_description ?? tokenRes.status}`);

const AUTH = { Authorization: `Bearer ${tokenBody.access_token}`, 'Content-Type': 'application/json' };

function enc(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(enc) } };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, enc(v)])) } };
}

function dec(value) {
  if (!value) return null;
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.integerValue !== undefined) return Number(value.integerValue);
  if (value.doubleValue !== undefined) return value.doubleValue;
  if (value.booleanValue !== undefined) return value.booleanValue;
  if (value.timestampValue !== undefined) return value.timestampValue;
  if (value.arrayValue) return (value.arrayValue.values ?? []).map(dec);
  if (value.mapValue) return Object.fromEntries(Object.entries(value.mapValue.fields ?? {}).map(([k, v]) => [k, dec(v)]));
  return null;
}

const encodeDoc = (data) => ({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) });

async function listCollection(collectionId) {
  const out = [];
  let pageToken = '';
  do {
    const url = `${BASE}/${collectionId}?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url, { headers: AUTH });
    if (!res.ok) throw new Error(`Read ${collectionId}: ${res.status}`);
    const body = await res.json();
    out.push(...(body.documents ?? []));
    pageToken = body.nextPageToken ?? '';
  } while (pageToken);
  return out;
}

async function createDoc(collectionId, docId, data) {
  const res = await fetch(`${BASE}/${collectionId}?documentId=${encodeURIComponent(docId)}`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify(encodeDoc(data)),
  });
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(`Create ${collectionId}/${docId}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return true;
}

async function patchDoc(docPath, data) {
  const mask = Object.keys(data).map((key) => `updateMask.fieldPaths=${encodeURIComponent(key)}`).join('&');
  const res = await fetch(`${BASE}/${docPath}?${mask}`, {
    method: 'PATCH',
    headers: AUTH,
    body: JSON.stringify(encodeDoc(data)),
  });
  if (!res.ok) throw new Error(`Patch ${docPath}: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

const COMMENTS = {
  5: [
    'Sản phẩm đúng mô tả, đóng gói kỹ và giao nhanh.',
    'Dùng rất ổn trong tầm giá, mình sẽ mua lại.',
    'Shop tư vấn nhiệt tình, hàng nhận nguyên vẹn.',
    'Chất lượng tốt hơn mình mong đợi. Rất đáng tiền.',
    'Mẫu mã giống ảnh, giao đúng hẹn. Rất hài lòng.',
    'Mua lần hai vẫn ưng, giới thiệu cho bạn bè luôn.',
  ],
  4: [
    'Hàng ổn, đóng gói cẩn thận, chỉ hơi chậm so với dự kiến.',
    'Chất lượng tốt trong tầm giá, dùng thấy tiện.',
    'Đúng mẫu đã đặt, shop phản hồi nhanh.',
    'Sản phẩm ổn, mình thấy phù hợp nhu cầu hằng ngày.',
    'Giao hàng đúng hẹn, hàng không bị trầy xước.',
  ],
};

console.log('Đọc dữ liệu hiện có…');
const [users, products, reviews, orders] = await Promise.all([
  listCollection('users'),
  listCollection('products'),
  listCollection('reviews'),
  listCollection('orders'),
]);

const buyers = users
  .filter((doc) => dec(doc.fields?.role) === 'buyer')
  .map((doc) => ({ uid: doc.name.split('/').pop(), name: dec(doc.fields?.name) || 'Người mua' }))
  .sort((a, b) => a.uid.localeCompare(b.uid));
if (!buyers.length) throw new Error('Không có tài khoản buyer nào.');

const reviewCountByProduct = new Map();
const reviewedPairs = new Set();
for (const doc of reviews) {
  const fields = doc.fields ?? {};
  const productId = dec(fields.productId);
  if (!productId) continue;
  reviewCountByProduct.set(productId, (reviewCountByProduct.get(productId) ?? 0) + 1);
  reviewedPairs.add(`${productId}_${dec(fields.buyerId)}`);
}

const donePairs = new Set();
for (const doc of orders) {
  const fields = doc.fields ?? {};
  if (dec(fields.status) !== 'done') continue;
  for (const item of dec(fields.items) ?? []) {
    if (item?.productId) donePairs.add(`${item.productId}_${dec(fields.buyerId)}`);
  }
}

const missing = products
  .map((doc) => ({
    id: doc.name.split('/').pop(),
    fields: doc.fields ?? {},
  }))
  .filter((p) => !(reviewCountByProduct.get(p.id) > 0));

console.log(`Có ${missing.length}/${products.length} sản phẩm chưa có đánh giá.`);

const now = Date.now();
let createdReviews = 0;
let createdOrders = 0;
const touchedProducts = new Map();

for (let i = 0; i < missing.length; i++) {
  const product = missing[i];
  const fields = product.fields;
  const name = dec(fields.name) || 'Sản phẩm';
  const sellerId = dec(fields.sellerId) || '';
  const sellerName = dec(fields.sellerName) || 'Người bán';
  const price = Number(dec(fields.price) ?? 0);
  const count = 1 + (i % 2);
  let used = 0;

  for (let j = 0; j < count; j++) {
    const buyer = buyers[(i * 2 + j) % buyers.length];
    const pair = `${product.id}_${buyer.uid}`;
    if (reviewedPairs.has(pair)) continue;

    const rating = (i + j) % 4 === 3 ? 4 : 5;
    const at = new Date(now - (j + 1) * 86400000 - i * 3600000);

    if (!donePairs.has(pair)) {
      const orderId = `seed-review-order-${product.id}-${j + 1}`;
      const created = await createDoc('orders', orderId, {
        buyerId: buyer.uid,
        buyerName: buyer.name,
        sellerId,
        sellerName,
        items: [{ productId: product.id, name, price, qty: 1 }],
        total: price,
        status: 'done',
        address: '27 Nguyễn Văn Linh, Hải Châu, Đà Nẵng',
        phone: '0912 374 186',
        note: '',
        statusHistory: [
          { status: 'pending', at: new Date(+at - 172800000) },
          { status: 'shipping', at: new Date(+at - 86400000) },
          { status: 'done', at },
        ],
        createdAt: new Date(+at - 172800000),
        updatedAt: at,
        seed: SEED,
      });
      if (created) createdOrders++;
      donePairs.add(pair);
    }

    const ok = await createDoc('reviews', pair, {
      productId: product.id,
      buyerId: buyer.uid,
      buyerName: buyer.name,
      rating,
      comment: COMMENTS[rating][(i + j) % COMMENTS[rating].length],
      createdAt: at,
      updatedAt: at,
      seed: SEED,
    });
    if (ok) {
      createdReviews++;
      used++;
      reviewedPairs.add(pair);
      reviewCountByProduct.set(product.id, (reviewCountByProduct.get(product.id) ?? 0) + 1);
    }
  }

  if (used > 0) touchedProducts.set(product.id, name);
  if ((i + 1) % 10 === 0) console.log(`  …${i + 1}/${missing.length} sản phẩm`);
}

console.log('Tính lại điểm cho mọi sản phẩm có review…');
const allReviews = await listCollection('reviews');
const totals = new Map();
for (const doc of allReviews) {
  const fields = doc.fields ?? {};
  const productId = dec(fields.productId);
  const rating = Number(dec(fields.rating));
  if (!productId || !Number.isFinite(rating)) continue;
  const current = totals.get(productId) ?? { sum: 0, count: 0 };
  current.sum += rating;
  current.count += 1;
  totals.set(productId, current);
}

let updatedProducts = 0;
for (const product of products) {
  const id = product.name.split('/').pop();
  const total = totals.get(id);
  const ratingCount = total?.count ?? 0;
  const ratingAvg = ratingCount ? Math.round((total.sum / ratingCount) * 10) / 10 : 0;
  const prevCount = Number(dec(product.fields?.ratingCount) ?? 0);
  const prevAvg = Number(dec(product.fields?.ratingAvg) ?? 0);
  if (prevCount === ratingCount && Math.abs(prevAvg - ratingAvg) < 0.05) continue;
  await patchDoc(`products/${id}`, { ratingAvg, ratingCount });
  updatedProducts++;
}

console.log(`Hoàn tất: ${createdReviews} đánh giá mới, ${createdOrders} đơn done mới, ${touchedProducts.size} sản phẩm được đánh giá, ${updatedProducts} sản phẩm cập nhật điểm.`);
