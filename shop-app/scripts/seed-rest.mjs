/**
 * Seed shop-app qua Firestore REST + Identity Toolkit REST, dùng refresh token của Firebase CLI.
 * Chỉ dùng các sản phẩm ĐÃ CÓ SẴN trong Firestore (không tạo sản phẩm mới).
 *
 * Chạy:   node scripts/seed-rest.mjs [--reset]
 * yêu cầu: đã `npx firebase-tools login`
 */
import fs from 'node:fs';
import path from 'node:path';

const PROJECT = 'multiplatformproject';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const SEED = 'seed-v1';
const RESET = process.argv.includes('--reset');

// ---------- auth ----------
const CFG = path.join(process.env.USERPROFILE, '.config', 'configstore', 'firebase-tools.json');
if (!fs.existsSync(CFG)) throw new Error('Không thấy cấu hình Firebase CLI. Chạy: npx firebase-tools login');
const cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'));
const refreshToken = cfg?.tokens?.refresh_token;

async function getToken() {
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
  const j = await res.json();
  if (!res.ok) throw new Error(`Refresh token lỗi: ${j.error_description ?? res.status}`);
  return j.access_token;
}

const TOKEN = await getToken();
const AUTH = { Authorization: `Bearer ${TOKEN}` };

// ---------- Firestore encoding ----------
function enc(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (v && typeof v === 'object' && v.__ts) {
    return { timestampValue: new Date(v.__ts).toISOString() };
  }
  if (v && typeof v === 'object') {
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  }
  throw new Error(`Không encode được: ${String(v)}`);
}
const encodeDoc = (obj) => ({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, enc(v)])) });
const T = (ms) => ({ __ts: ms });

function dec(v) {
  if (!v) return null;
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.doubleValue !== undefined) return v.doubleValue;
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.timestampValue !== undefined) return v.timestampValue;
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(dec);
  if (v.mapValue) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, dec(x)]));
  return null;
}

const id = () =>
  Array.from({ length: 20 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 58)]).join('');

async function createDoc(colPath, data, docId = id()) {
  const res = await fetch(`${BASE}/${encodeURI(colPath)}?documentId=${docId}`, {
    method: 'POST',
    headers: { ...AUTH, 'Content-Type': 'application/json' },
    body: JSON.stringify(encodeDoc(data)),
  });
  if (!res.ok) throw new Error(`POST ${colPath}/${docId} → ${res.status} ${(await res.text()).slice(0, 300)}`);
  return docId;
}

async function setDocPath(docPath, data) {
  const res = await fetch(`${BASE}/${encodeURI(docPath)}`, {
    method: 'PATCH',
    headers: { ...AUTH, 'Content-Type': 'application/json' },
    body: JSON.stringify(encodeDoc(data)),
  });
  if (!res.ok) throw new Error(`PUT ${docPath} → ${res.status} ${(await res.text()).slice(0, 300)}`);
}

async function patchDoc(docPath, data) {
  const mask = Object.keys(data)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join('&');
  const res = await fetch(`${BASE}/${encodeURI(docPath)}?${mask}`, {
    method: 'PATCH',
    headers: { ...AUTH, 'Content-Type': 'application/json' },
    body: JSON.stringify(encodeDoc(data)),
  });
  if (!res.ok) throw new Error(`PATCH ${docPath} → ${res.status} ${(await res.text()).slice(0, 300)}`);
}

async function query(colPath, field, value) {
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: 'POST',
    headers: { ...AUTH, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: colPath }],
        where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: enc(value) } },
        limit: 500,
      },
    }),
  });
  if (!res.ok) throw new Error(`Query ${colPath} → ${res.status} ${(await res.text()).slice(0, 200)}`);
  const rows = await res.json();
  return rows
    .filter((r) => r.document)
    .map((r) => ({ path: r.document.name.split('/documents/')[1], fields: r.document.fields ?? {} }));
}

// Truy vấn một subcollection: parentPath là document chứa subcollection
async function querySubcollection(parentPath, colId, field, value) {
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: 'POST',
    headers: { ...AUTH, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: colId }],
        where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: enc(value) } },
        limit: 500,
      },
      parent: `projects/${PROJECT}/databases/(default)/documents/${parentPath}`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Query ${parentPath}/${colId} → ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
  const rows = await res.json();
  return rows
    .filter((r) => r.document)
    .map((r) => ({ path: r.document.name.split('/documents/')[1], fields: r.document.fields ?? {} }));
}

async function listCollection(colPath) {
  const out = [];
  let pageToken = '';
  do {
    const url = `${BASE}/${encodeURI(colPath)}?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url, { headers: AUTH });
    if (!res.ok) throw new Error(`List ${colPath} → ${res.status}`);
    const j = await res.json();
    (j.documents ?? []).forEach((d) => out.push(d));
    pageToken = j.nextPageToken ?? '';
  } while (pageToken);
  return out;
}

async function remove(paths) {
  for (const p of paths) {
    const res = await fetch(`${BASE}/${encodeURI(p)}`, { method: 'DELETE', headers: AUTH });
    if (!res.ok && res.status !== 404) {
      throw new Error(`DELETE ${p} → ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
  }
}

// ---------- dữ liệu ----------
const now = Date.now();
const daysAgo = (d, h = 0) => T(now - d * 86400000 - h * 3600000);

async function lookupUid(email) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:lookup`, {
    method: 'POST',
    headers: { ...AUTH, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: [email] }),
  });
  const j = await res.json();
  if (!res.ok || !j.users?.length) throw new Error(`Không tìm thấy tài khoản ${email}`);
  const u = j.users[0];
  return { uid: u.localId, email, name: u.displayName || email.split('@')[0] };
}

async function main() {
  console.log('Lấy uid…');
  const buyerA = await lookupUid('chinh@gmail.com');
  const buyerB = await lookupUid('baold.23it@vku.udn.vn');
  console.log(`  - ${buyerA.email} (${buyerA.name}) → ${buyerA.uid}`);
  console.log(`  - ${buyerB.email} (${buyerB.name}) → ${buyerB.uid}`);

  if (RESET) {
    console.log('Xoá dữ liệu seed cũ (kể cả sản phẩm seed)…');
    let removed = 0;
    for (const col of ['products', 'posts', 'orders', 'reviews', 'notifications', 'chats']) {
      const docs = await query(col, 'seed', SEED);
      if (col === 'chats') {
        for (const d of docs) {
          const msgs = await querySubcollection(d.path, 'messages', 'seed', SEED);
          await remove(msgs.map((m) => m.path));
        }
      }
      await remove(docs.map((d) => d.path));
      removed += docs.length;
    }
    const carts = await query('carts', 'seed', SEED);
    await remove(carts.map((c) => c.path));
    removed += carts.length;
    console.log(`  - đã xoá ${removed} tài liệu`);
  }

  console.log('Đọc sản phẩm có sẵn…');
  const all = (await listCollection('products')).map((d) => ({
    id: d.name.split('/').pop(),
    ...Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, dec(v)])),
  }));

  const isSeed = (p) => String(p.seed ?? '') === SEED;
  const catalog = all.filter((p) => !isSeed(p) && p.isActive !== false && Number(p.stock) > 0);
  console.log(`  - ${all.length} sản phẩm, dùng ${catalog.length} sản phẩm có sẵn`);

  const byName = (n) => catalog.find((p) => p.name === n);
  const sellerOf = (p) => ({ uid: p.sellerId, name: p.sellerName });

  // Sản phẩm đã chọn để tạo đơn / đánh giá / bài viết
  const picks = {
    phone: byName('iPhone 15 128GB'),
    laptop: byName('Laptop Dell Inspiron 15 i5'),
    tee: byName('Áo thun nam cotton basic'),
    fryer: byName('Nồi chiên không dầu 5L'),
    book: byName('Nhà Giả Kim'),
    serum: byName('Serum Vitamin C 30ml'),
    keyboard: byName('Bàn phím cơ Gaming RGB'),
    balo: byName('Balo laptop chống nước 15.6 inch'),
    tea: byName('Trà ô long túi lọc (hộp 25 gói)'),
    mouse: byName('Chuột không dây Logitech M331'),
    coffee: byName('Cà phê rang xay nguyên chất 500g'),
    jacket: byName('Áo khoác gió 2 lớp'),
  };

  const missing = Object.entries(picks).filter(([, p]) => !p).map(([k]) => k);
  if (missing.length) throw new Error(`Không tìm thấy sản phẩm có sẵn: ${missing.join(', ')}`);

  console.log('Hồ sơ người dùng…');
  await setDocPath(`users/${buyerA.uid}`, {
    uid: buyerA.uid, name: buyerA.name, email: buyerA.email, phone: '0912 374 186', avatar: '',
    role: 'buyer', sellerStatus: 'none', isBanned: false, seed: SEED,
  });
  await setDocPath(`users/${buyerB.uid}`, {
    uid: buyerB.uid, name: buyerB.name, email: buyerB.email, phone: '0987 640 219', avatar: '',
    role: 'admin', sellerStatus: 'none', isBanned: false, seed: SEED,
  });

  console.log('Đơn hàng (người bán là chủ sản phẩm có sẵn)…');
  const orderPlan = [
    { buyer: buyerB, seller: sellerOf(picks.phone), lines: [[picks.phone, 1]], status: 'done', days: 12, note: 'Giao giờ hành chính, gọi trước khi tới.' },
    { buyer: buyerB, seller: sellerOf(picks.fryer), lines: [[picks.fryer, 1], [picks.tea, 2]], status: 'shipping', days: 2, note: '' },
    { buyer: buyerA, seller: sellerOf(picks.tee), lines: [[picks.tee, 3], [picks.jacket, 1]], status: 'done', days: 6, note: 'Đóng gói kỹ giúp mình.' },
    { buyer: buyerA, seller: sellerOf(picks.keyboard), lines: [[picks.keyboard, 1]], status: 'pending', days: 0, note: 'Xin giao trước 18h.' },
    { buyer: buyerB, seller: sellerOf(picks.balo), lines: [[picks.balo, 1]], status: 'cancelled', days: 8, note: '' },
    { buyer: buyerA, seller: sellerOf(picks.book), lines: [[picks.book, 2]], status: 'shipping', days: 1, note: '' },
  ];

  const orders = [];
  for (const o of orderPlan) {
    const items = o.lines.map(([p, qty]) => ({ productId: p.id, name: p.name, price: p.price, qty }));
    const total = items.reduce((s, it) => s + it.price * it.qty, 0);
    const history = [{ status: 'pending', at: daysAgo(o.days, 3) }];
    if (o.status === 'shipping' || o.status === 'done') history.push({ status: 'shipping', at: daysAgo(o.days, 1) });
    if (o.status === 'done') history.push({ status: 'done', at: daysAgo(o.days - 1, 2) });
    if (o.status === 'cancelled') history.push({ status: 'cancelled', at: daysAgo(o.days, 1) });

    const docId = await createDoc('orders', {
      buyerId: o.buyer.uid, buyerName: o.buyer.name, sellerId: o.seller.uid, sellerName: o.seller.name,
      items, total, status: o.status,
      address: o.buyer === buyerA ? '27 Nguyễn Văn Linh, Hải Châu, Đà Nẵng' : '152 Tôn Đức Thắng, Liên Chiểu, Đà Nẵng',
      phone: o.buyer === buyerA ? '0912 374 186' : '0987 640 219',
      note: o.note ?? '', statusHistory: history,
      createdAt: daysAgo(o.days, 2), updatedAt: daysAgo(Math.max(o.days - 1, 0)), seed: SEED,
    });
    orders.push({ id: docId, ...o, items, total });
  }
  console.log(`  - ${orders.length} đơn hàng`);

  console.log('Đánh giá…');
  const reviews = [
    [orders[0].items[0], buyerB, 5, 'Máy nguyên seal, giao nhanh, đúng mô tả.'],
    [orders[2].items[0], buyerA, 4, 'Vải mát, form rộng vừa. Giặt máy không bai.'],
    [orders[2].items[1], buyerA, 5, 'Khoác đi mưa nhẹ ổn, lớp trong thoáng.'],
    [orders[5].items[0], buyerA, 5, 'Sách in đẹp, giao trong hộp cứng nên không quăn góc.'],
    [orders[1].items[0], buyerB, 4, 'Chiên ít dầu, giỏ 5L vừa đủ cho gia đình 3 người.'],
  ];
  for (const [it, buyer, rating, comment] of reviews) {
    await setDocPath(`reviews/${it.productId}_${buyer.uid}`, {
      productId: it.productId, buyerId: buyer.uid, buyerName: buyer.name, rating, comment,
      createdAt: daysAgo(3, 4), updatedAt: daysAgo(3, 4), seed: SEED,
    });
  }

  // Cập nhật điểm trung bình cho các sản phẩm vừa được đánh giá
  const agg = new Map();
  reviews.forEach(([it, , rating]) => {
    const cur = agg.get(it.productId) ?? { sum: 0, count: 0 };
    cur.sum += rating;
    cur.count += 1;
    agg.set(it.productId, cur);
  });
  for (const [productId, { sum, count }] of agg) {
    const product = all.find((p) => p.id === productId);
    if (!product) continue;
    const prevCount = Number(product.ratingCount ?? 0);
    const prevAvg = Number(product.ratingAvg ?? 0);
    const newCount = prevCount + count;
    const newAvg = (prevAvg * prevCount + sum) / newCount;
    await patchDoc(`products/${productId}`, {
      ratingAvg: Math.round(newAvg * 10) / 10,
      ratingCount: newCount,
    });
  }
  console.log(`  - ${reviews.length} đánh giá`);

  console.log('Bài viết…');
  const postPlan = [
    [buyerA, 'Dùng thử áo thun cotton basic của shop sau 3 lần giặt: form vẫn giữ, cổ không giãn. Đang canh đợt restock thêm màu.', picks.tee, [buyerB.uid], 1],
    [buyerB, 'Góc làm việc gọn lại hẳn sau khi đổi sang bàn phím cơ nhỏ hơn. Gõ êm, không ồn khi họp online.', picks.keyboard, [buyerA.uid], 4],
    [buyerA, 'Đọc xong Nhà Giả Kim trong 2 tối. Bản in này khổ nhỏ, dễ mang theo khi đi tàu.', picks.book, [], 9],
    [buyerB, 'Trà ô long túi lọc tiện cho buổi họp sáng, hương nhẹ không chát. Mua hộp 25 gói dùng gần tháng.', picks.tea, [buyerA.uid], 14],
    [buyerA, 'Serum dùng được 3 tuần, da không kích ứng. Chỉ hơi lăn tăn vì chai thuỷ tinh dễ vỡ khi mang đi xa.', picks.serum, [], 20],
  ];
  for (const [author, text, product, likedBy, days] of postPlan) {
    await createDoc('posts', {
      authorId: author.uid, authorName: author.name, authorRole: 'buyer', text,
      imageUrl: product?.images?.[0] ?? '',
      product: product
        ? { id: product.id, name: product.name, price: product.price, image: product.images?.[0] ?? '' }
        : null,
      likedBy, createdAt: daysAgo(days, 5), seed: SEED,
    });
  }
  console.log(`  - ${postPlan.length} bài viết`);

  console.log('Thông báo…');
  const owner = sellerOf(picks.phone);
  const notifPlan = [
    [buyerA, owner, 'Có đơn hàng mới', `${buyerA.name} đặt 1 x ${picks.keyboard.name}`, 'order_seller', orders[3].id, false, 0],
    [buyerB, owner, 'Có đơn hàng mới', `${buyerB.name} đặt 1 x ${picks.phone.name}`, 'order_seller', orders[0].id, true, 12],
    [buyerA, owner, 'Đơn hàng đang được giao', `Đơn ${picks.book.name} đã được người bán gửi đi.`, 'order_buyer', orders[5].id, false, 1],
    [buyerB, owner, 'Đơn hàng đang được giao', `Đơn ${picks.fryer.name} đã được người bán gửi đi.`, 'order_buyer', orders[1].id, false, 1],
    [buyerB, owner, 'Khách đã nhận hàng', `${buyerA.name} xác nhận đã nhận đơn hàng`, 'order_buyer', orders[2].id, true, 5],
  ];
  for (const [to, from, title, body, type, refId, isRead, days] of notifPlan) {
    await createDoc('notifications', {
      userId: to.uid, fromId: from.uid, fromName: from.name, refId, title, body, type, isRead,
      createdAt: daysAgo(days, 6), seed: SEED,
    });
  }
  console.log(`  - ${notifPlan.length} thông báo`);

  console.log('Hội thoại…');
  const chatId = [buyerA.uid, buyerB.uid].sort().join('_');
  await setDocPath(`chats/${chatId}`, {
    participants: [buyerA.uid, buyerB.uid],
    names: { [buyerA.uid]: buyerA.name, [buyerB.uid]: buyerB.name },
    lastMessage: 'Ok, mình chuyển khoản luôn nhé.',
    updatedAt: daysAgo(0, 2), seed: SEED,
  });
  const msgs = [
    [buyerA, `Bạn còn ${picks.keyboard.name} màu đen không?`, 70],
    [buyerB, 'Mình không bán món đó, bạn nhắn shop lebao thử xem.', 62],
    [buyerA, 'Ừ nhỉ, mình nhầm. Mà cuốn Nhà Giả Kim bạn mua ổn không?', 48],
    [buyerB, 'Ổn, bản in đẹp. Mình gửi link cho bạn nếu cần.', 40],
    [buyerA, 'Ok, mình chuyển khoản luôn nhé.', 33],
  ];
  for (const [from, text, m] of msgs) {
    await createDoc(`chats/${chatId}/messages`, {
      senderId: from.uid, text, createdAt: T(now - m * 60000), seed: SEED,
    });
  }
  console.log(`  - 1 hội thoại, ${msgs.length} tin nhắn`);

  console.log('Giỏ hàng…');
  await setDocPath(`carts/${buyerA.uid}`, {
    uid: buyerA.uid,
    items: [
      { productId: picks.phone.id, qty: 1 },
      { productId: picks.serum.id, qty: 2 },
    ],
    updatedAt: daysAgo(0, 1), seed: SEED,
  });
  await setDocPath(`carts/${buyerB.uid}`, {
    uid: buyerB.uid,
    items: [
      { productId: picks.laptop.id, qty: 1 },
      { productId: picks.mouse.id, qty: 1 },
      { productId: picks.coffee.id, qty: 2 },
    ],
    updatedAt: daysAgo(0, 2), seed: SEED,
  });
  console.log('  - 2 giỏ hàng');

  console.log('\nXong. Đăng nhập chinh@gmail.com hoặc baold.23it@vku.udn.vn (mật khẩu 123456).');
}

main().catch((e) => {
  console.error('\nSeed thất bại:', e.message);
  process.exit(1);
});
