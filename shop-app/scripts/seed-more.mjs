/** Add a small, repeatable demo dataset without resetting existing records. */
import fs from 'node:fs';
import path from 'node:path';

const PROJECT = 'multiplatformproject';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const SEED = 'seed-v2';
const PASSWORD = '123456';
const BUYERS = [1, 2, 3, 4].map((n) => ({
  email: `seedv2.buyer${n}@shop-app-demo.com`,
  name: `Demo Buyer ${n}`,
}));

function readEnv(name) {
  if (process.env[name]) return process.env[name];
  const file = path.join(process.cwd(), '.env');
  if (!fs.existsSync(file)) return undefined;
  const line = fs.readFileSync(file, 'utf8').split(/\r?\n/).find((entry) =>
    entry.trim().startsWith(`${name}=`)
  );
  return line?.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '');
}

const API_KEY = readEnv('EXPO_PUBLIC_FIREBASE_API_KEY');
if (!API_KEY) throw new Error('Thiếu EXPO_PUBLIC_FIREBASE_API_KEY trong .env');

const firebaseConfig = path.join(process.env.USERPROFILE, '.config', 'configstore', 'firebase-tools.json');
if (!fs.existsSync(firebaseConfig)) throw new Error('Chạy npx firebase-tools login trước khi seed.');
const refreshToken = JSON.parse(fs.readFileSync(firebaseConfig, 'utf8'))?.tokens?.refresh_token;
if (!refreshToken) throw new Error('Firebase CLI chưa có refresh token. Chạy npx firebase-tools login.');

async function getAccessToken() {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
      client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
    }),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(`Firebase CLI auth: ${result.error_description ?? res.status}`);
  return result.access_token;
}

const TOKEN = await getAccessToken();
const AUTH = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };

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
  const result = [];
  let pageToken = '';
  do {
    const url = `${BASE}/${collectionId}?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url, { headers: AUTH });
    if (!res.ok) throw new Error(`Read ${collectionId}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    const body = await res.json();
    result.push(...(body.documents ?? []));
    pageToken = body.nextPageToken ?? '';
  } while (pageToken);
  return result;
}

async function createDoc(collectionId, docId, data) {
  const res = await fetch(`${BASE}/${collectionId}?documentId=${encodeURIComponent(docId)}`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify(encodeDoc(data)),
  });
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(`Create ${collectionId}/${docId}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return true;
}

async function createAuthUser({ email, name }) {
  const baseUrl = `https://identitytoolkit.googleapis.com/v1/accounts`;
  let res = await fetch(`${baseUrl}:signUp?key=${encodeURIComponent(API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, displayName: name, returnSecureToken: true }),
  });
  let account = await res.json();
  if (res.ok) return { uid: account.localId, email, name, created: true };

  if (account.error?.message !== 'EMAIL_EXISTS') {
    throw new Error(`Create Auth account ${email}: ${account.error?.message ?? res.status}`);
  }

  res = await fetch(`${baseUrl}:signInWithPassword?key=${encodeURIComponent(API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  });
  account = await res.json();
  if (!res.ok) {
    throw new Error(`Tài khoản ${email} đã tồn tại nhưng không dùng được mật khẩu seed; không tự ý đổi mật khẩu.`);
  }
  return { uid: account.localId, email, name, created: false };
}

async function main() {
  console.log('Tìm người bán hiện có…');
  const users = await listCollection('users');
  const sellers = users
    .filter((doc) => dec(doc.fields?.role) === 'seller')
    .map((doc) => ({
      uid: doc.name.split('/').pop(),
      name: dec(doc.fields?.name) || 'Người bán',
      email: dec(doc.fields?.email) || '',
    }))
    .sort((a, b) => a.email.localeCompare(b.email));
  if (sellers.length < 4) throw new Error(`Cần ít nhất 4 seller, hiện có ${sellers.length}.`);

  const authUsers = [];
  for (const buyer of BUYERS) authUsers.push(await createAuthUser(buyer));
  for (const buyer of authUsers) {
    await createDoc('users', buyer.uid, {
      uid: buyer.uid,
      name: buyer.name,
      email: buyer.email,
      role: 'buyer',
      sellerStatus: 'none',
      isBanned: false,
      createdAt: new Date(),
      seed: SEED,
    });
  }

  const existingProducts = await listCollection('products');
  const sellerProductImages = new Map(sellers.map((seller) => [seller.uid, []]));
  for (const product of existingProducts) {
    const fields = product.fields ?? {};
    const sellerId = dec(fields.sellerId);
    const images = dec(fields.images) ?? [];
    if (sellerProductImages.has(sellerId) && images[0]) sellerProductImages.get(sellerId).push(images[0]);
  }

  const now = Date.now();
  const productTemplates = [
    { name: 'Bình giữ nhiệt inox 500ml', description: 'Thép không gỉ, giữ nóng lạnh tiện mang theo.', category: 'Gia dụng', price: 189000, stock: 24 },
    { name: 'Tai nghe Bluetooth gọn nhẹ', description: 'Kết nối ổn định, hộp sạc nhỏ gọn, phù hợp đi làm.', category: 'Điện tử', price: 329000, stock: 18 },
    { name: 'Túi tote canvas tối giản', description: 'Vải canvas dày, quai chắc, dùng hằng ngày.', category: 'Thời trang', price: 129000, stock: 32 },
    { name: 'Đèn bàn LED cảm ứng', description: 'Ba mức sáng, cổ đèn điều chỉnh linh hoạt.', category: 'Gia dụng', price: 259000, stock: 15 },
    { name: 'Sổ tay bìa cứng A5', description: 'Giấy dày, 160 trang, thích hợp ghi chú và học tập.', category: 'Văn phòng phẩm', price: 79000, stock: 40 },
    { name: 'Chuột Bluetooth silent', description: 'Thiết kế đối xứng, thao tác êm và dễ mang theo.', category: 'Điện tử', price: 219000, stock: 21 },
    { name: 'Áo sơ mi linen tay ngắn', description: 'Chất vải thoáng nhẹ, phom rộng dễ phối đồ.', category: 'Thời trang', price: 289000, stock: 14 },
    { name: 'Hộp cơm văn phòng 2 tầng', description: 'Hai ngăn tiện dụng, nắp khóa kín, dễ vệ sinh.', category: 'Gia dụng', price: 149000, stock: 27 },
  ];

  const products = [];
  for (let i = 0; i < productTemplates.length; i++) {
    const seller = sellers[i % 4];
    const template = productTemplates[i];
    const imageList = sellerProductImages.get(seller.uid);
    const product = {
      ...template,
      sellerId: seller.uid,
      sellerName: seller.name,
      images: imageList.length ? [imageList[i % imageList.length]] : [],
      isActive: true,
      ratingAvg: i < 4 ? [5, 4, 5, 4][i] : 0,
      ratingCount: i < 4 ? 1 : 0,
      createdAt: new Date(now - (8 - i) * 3600000),
      seed: SEED,
    };
    const id = `seedv2-product-${String(i + 1).padStart(2, '0')}`;
    await createDoc('products', id, product);
    products.push({ id, ...product });
  }

  const posts = [
    ['Mình mang bình giữ nhiệt đi làm cả tuần, giữ lạnh khá lâu và không bị rò nước.', products[0]],
    ['Tai nghe nhẹ, kết nối điện thoại nhanh. Dùng họp online ổn trong tầm giá.', products[1]],
    ['Túi tote vải dày hơn mình nghĩ, đựng laptop và sổ vẫn vừa.', products[2]],
    ['Đèn bàn có thể chỉnh độ sáng, buổi tối đọc sách dễ chịu hơn.', products[3]],
    ['Sổ giấy dày, viết bút mực không bị lem nhiều. Mình sẽ mua thêm.', products[4]],
    ['Chuột bấm êm, kích thước vừa tay và kết nối Bluetooth khá nhanh.', products[5]],
    ['Áo linen mặc thoáng, phom rộng nên phối với quần jean rất tiện.', products[6]],
    ['Hộp cơm chia ngăn tiện chuẩn bị bữa trưa mang đến văn phòng.', products[7]],
  ];
  for (let i = 0; i < posts.length; i++) {
    const buyer = authUsers[i % authUsers.length];
    const [text, product] = posts[i];
    await createDoc('posts', `seedv2-post-${String(i + 1).padStart(2, '0')}`, {
      authorId: buyer.uid,
      authorName: buyer.name,
      authorRole: 'buyer',
      text,
      imageUrl: product.images[0] ?? '',
      product: { id: product.id, name: product.name, price: product.price, image: product.images[0] ?? '' },
      likedBy: [authUsers[(i + 1) % authUsers.length].uid],
      createdAt: new Date(now - i * 3600000),
      seed: SEED,
    });
  }

  const orderIds = [];
  for (let i = 0; i < 8; i++) {
    const product = products[i];
    const buyer = authUsers[i % authUsers.length];
    const status = i < 4 ? 'done' : 'shipping';
    const createdAt = new Date(now - (i + 2) * 86400000);
    const orderId = `seedv2-order-${String(i + 1).padStart(2, '0')}`;
    orderIds.push(orderId);
    await createDoc('orders', orderId, {
      buyerId: buyer.uid,
      buyerName: buyer.name,
      sellerId: product.sellerId,
      sellerName: product.sellerName,
      items: [{ productId: product.id, name: product.name, price: product.price, qty: 1 }],
      total: product.price,
      status,
      address: `${20 + i} Nguyễn Văn Linh, Hải Châu, Đà Nẵng`,
      phone: `090000000${i + 1}`,
      note: '',
      statusHistory: status === 'done'
        ? [{ status: 'pending', at: createdAt }, { status: 'shipping', at: new Date(+createdAt + 3600000) }, { status: 'done', at: new Date(+createdAt + 86400000) }]
        : [{ status: 'pending', at: createdAt }, { status: 'shipping', at: new Date(+createdAt + 3600000) }],
      createdAt,
      updatedAt: new Date(+createdAt + (status === 'done' ? 86400000 : 3600000)),
      seed: SEED,
    });
    if (i < 4) {
      await createDoc('reviews', `${product.id}_${buyer.uid}`, {
        productId: product.id,
        buyerId: buyer.uid,
        buyerName: buyer.name,
        rating: product.ratingAvg,
        comment: 'Sản phẩm đúng mô tả, đóng gói cẩn thận và giao hàng nhanh.',
        createdAt: new Date(+createdAt + 86400000),
        updatedAt: new Date(+createdAt + 86400000),
        seed: SEED,
      });
    }
  }

  const chatScripts = [
    [
      ['Chào shop, bình giữ nhiệt có màu khác không ạ?', 0, 0],
      ['Chào bạn, hiện shop còn màu bạc và xanh navy nhé.', 1, 2],
      ['Mình lấy màu xanh navy, đặt trên app rồi ạ.', 0, 7],
      ['Shop đã nhận đơn, sẽ gửi hàng trong hôm nay.', 1, 11],
    ],
    [
      ['Tai nghe này dùng được với laptop Windows không shop?', 0, 0],
      ['Dùng được bạn nhé, kết nối Bluetooth như với điện thoại.', 1, 3],
      ['Cảm ơn shop, mình vừa đặt hàng.', 0, 8],
      ['Shop cảm ơn bạn, đơn sẽ được đóng gói cẩn thận.', 1, 12],
    ],
    [
      ['Túi tote có đựng vừa laptop 14 inch không ạ?', 0, 0],
      ['Vừa nhé bạn, phần đáy túi khá rộng.', 1, 4],
      ['Shop chụp giúp mình màu be được không?', 0, 8],
      ['Mình gửi ảnh qua trang sản phẩm rồi nhé.', 1, 13],
    ],
    [
      ['Đèn bàn có dùng cổng USB-C không shop?', 0, 0],
      ['Đèn dùng dây USB-C, shop tặng kèm dây trong hộp.', 1, 2],
      ['Thời gian bảo hành bao lâu vậy ạ?', 0, 6],
      ['Sản phẩm được bảo hành 6 tháng bạn nhé.', 1, 10],
    ],
  ];

  for (let i = 0; i < chatScripts.length; i++) {
    const buyer = authUsers[i];
    const seller = sellers[i];
    const chatId = [buyer.uid, seller.uid].sort().join('_');
    const script = chatScripts[i];
    const last = script[script.length - 1];
    const lastMessage = last[0];
    const updatedAt = new Date(now - last[2] * 60000);
    await createDoc('chats', chatId, {
      participants: [buyer.uid, seller.uid],
      names: { [buyer.uid]: buyer.name, [seller.uid]: seller.name },
      lastMessage,
      updatedAt,
      seed: SEED,
    });
    for (let j = 0; j < script.length; j++) {
      const [text, senderIndex, minutesAgo] = script[j];
      const sender = senderIndex === 0 ? buyer : seller;
      await createDoc(`chats/${chatId}/messages`, `seedv2-message-${String(i + 1).padStart(2, '0')}-${String(j + 1).padStart(2, '0')}`, {
        senderId: sender.uid,
        text,
        createdAt: new Date(now - minutesAgo * 60000),
        seed: SEED,
      });
    }
  }

  console.log('Seed bổ sung hoàn tất (không xóa dữ liệu hiện tại).');
  console.log(`Tài khoản demo mới: ${authUsers.map((u) => u.email).join(', ')}`);
  console.log(`Mật khẩu các tài khoản mới: ${PASSWORD}`);
  console.log(`Đã xử lý ${productTemplates.length} sản phẩm, ${posts.length} bài viết, 8 đơn hàng, 4 đánh giá, 4 hội thoại và 16 tin nhắn seed-v2.`);
  console.log(`Tài khoản buyer mới: ${authUsers.filter((u) => u.created).length}; tài khoản đã có từ lần chạy trước: ${authUsers.filter((u) => !u.created).length}.`);
}

main().catch((error) => {
  console.error('Seed bổ sung thất bại:', error.message);
  process.exit(1);
});
