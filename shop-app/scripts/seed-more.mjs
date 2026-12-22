/** Add repeatable demo data using existing accounts only. */
import fs from 'node:fs';
import path from 'node:path';

const PROJECT = 'multiplatformproject';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const SEED = 'seed-v3';
const BUYER_EMAILS = [1, 2, 3, 4].map((n) => `seedv2.buyer${n}@shop-app-demo.com`);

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

async function patchDoc(docPath, data) {
  const mask = Object.keys(data).map((key) => `updateMask.fieldPaths=${encodeURIComponent(key)}`).join('&');
  const res = await fetch(`${BASE}/${docPath}?${mask}`, {
    method: 'PATCH',
    headers: AUTH,
    body: JSON.stringify(encodeDoc(data)),
  });
  if (!res.ok) throw new Error(`Update ${docPath}: ${res.status} ${(await res.text()).slice(0, 300)}`);
}

async function main() {
  console.log('Tìm tài khoản hiện có, không tạo tài khoản…');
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

  const authUsers = BUYER_EMAILS.map((email) => {
    const profile = users.find((doc) => dec(doc.fields?.email) === email);
    if (!profile) throw new Error(`Không tìm thấy tài khoản buyer đã có: ${email}. Dừng, không tạo tài khoản mới.`);
    if (dec(profile.fields?.role) !== 'buyer') throw new Error(`Tài khoản ${email} không còn role buyer.`);
    return { uid: profile.name.split('/').pop(), email, name: dec(profile.fields?.name) || email.split('@')[0] };
  });

  const existingProducts = await listCollection('products');
  const sellerProductImages = new Map(sellers.map((seller) => [seller.uid, []]));
  for (const product of existingProducts) {
    const fields = product.fields ?? {};
    const sellerId = dec(fields.sellerId);
    const images = dec(fields.images) ?? [];
    if (sellerProductImages.has(sellerId) && images[0]) sellerProductImages.get(sellerId).push(images[0]);
  }

  const now = Date.now();
  const catalog = [
    ['Bình giữ nhiệt inox 500ml', 'Gia dụng', 'Thép không gỉ, giữ nóng lạnh tiện mang theo.', 189000],
    ['Tai nghe Bluetooth gọn nhẹ', 'Điện tử', 'Kết nối ổn định, hộp sạc nhỏ gọn, phù hợp đi làm.', 329000],
    ['Túi tote canvas tối giản', 'Thời trang', 'Vải canvas dày, quai chắc, dùng hằng ngày.', 129000],
    ['Đèn bàn LED cảm ứng', 'Gia dụng', 'Ba mức sáng, cổ đèn điều chỉnh linh hoạt.', 259000],
    ['Sổ tay bìa cứng A5', 'Văn phòng phẩm', 'Giấy dày, 160 trang, thích hợp ghi chú và học tập.', 79000],
    ['Chuột Bluetooth silent', 'Điện tử', 'Thiết kế đối xứng, thao tác êm và dễ mang theo.', 219000],
    ['Áo sơ mi linen tay ngắn', 'Thời trang', 'Chất vải thoáng nhẹ, phom rộng dễ phối đồ.', 289000],
    ['Hộp cơm văn phòng 2 tầng', 'Gia dụng', 'Hai ngăn tiện dụng, nắp khóa kín, dễ vệ sinh.', 149000],
    ['Bàn phím cơ mini 68 phím', 'Điện tử', 'Layout gọn, switch êm, phù hợp góc làm việc nhỏ.', 649000],
    ['Balo laptop chống nước', 'Thời trang', 'Ngăn chống sốc riêng, lưng thoáng khí.', 459000],
    ['Kem chống nắng SPF50', 'Làm đẹp', 'Kết cấu nhẹ, thấm nhanh, phù hợp sử dụng hằng ngày.', 235000],
    ['Bộ cốc sứ uống trà', 'Gia dụng', 'Gốm tráng men dễ vệ sinh, thiết kế thanh lịch.', 179000],
    ['Giá đỡ laptop hợp kim', 'Điện tử', 'Điều chỉnh độ cao, hỗ trợ tư thế ngồi làm việc.', 315000],
    ['Ví da mini unisex', 'Thời trang', 'Nhiều ngăn thẻ, kiểu dáng mỏng gọn.', 199000],
    ['Tinh dầu khuếch tán 100ml', 'Gia dụng', 'Hương dịu nhẹ, dùng cho phòng ngủ và bàn làm việc.', 159000],
    ['Bút gel mực đen 0.5mm', 'Văn phòng phẩm', 'Nét viết đều, khô nhanh, phù hợp ghi chép.', 12000],
    ['Sạc nhanh USB-C 30W', 'Điện tử', 'Thiết kế nhỏ gọn, hỗ trợ sạc nhanh thiết bị tương thích.', 289000],
    ['Áo thun cotton basic', 'Thời trang', 'Cotton mềm thoáng, phom cơ bản dễ phối đồ.', 159000],
    ['Kệ sách để bàn 2 tầng', 'Gia dụng', 'Lắp ráp đơn giản, tối ưu không gian học tập.', 225000],
    ['Bình tưới cây mini', 'Gia dụng', 'Vòi tưới nhỏ, dễ kiểm soát lượng nước.', 69000],
    ['Webcam Full HD có mic', 'Điện tử', 'Hình ảnh rõ nét cho học trực tuyến và họp từ xa.', 499000],
    ['Nón lưỡi trai cotton', 'Thời trang', 'Chất liệu nhẹ, khóa điều chỉnh kích cỡ phía sau.', 119000],
    ['Khay đựng đồ đa năng', 'Gia dụng', 'Sắp xếp vật dụng gọn gàng trên bàn hoặc kệ.', 89000],
    ['Bộ giấy note nhiều màu', 'Văn phòng phẩm', 'Nhiều kích thước tiện đánh dấu và ghi chú.', 39000],
    ['Loa Bluetooth để bàn', 'Điện tử', 'Âm thanh cân bằng, kết nối không dây thuận tiện.', 389000],
    ['Khăn choàng cotton mềm', 'Thời trang', 'Chất vải nhẹ, dễ phối cho nhiều mùa.', 139000],
    ['Hộp đựng gia vị 4 ngăn', 'Gia dụng', 'Các ngăn riêng biệt, nắp kín giữ vệ sinh.', 129000],
    ['Bộ cọ trang điểm cơ bản', 'Làm đẹp', 'Lông cọ mềm, đủ dụng cụ cho trang điểm hằng ngày.', 189000],
    ['Đế sạc không dây 15W', 'Điện tử', 'Sạc tiện lợi cho thiết bị hỗ trợ chuẩn Qi.', 299000],
    ['Túi đeo chéo nhỏ gọn', 'Thời trang', 'Ngăn khóa kéo tiện dụng, dây đeo có thể điều chỉnh.', 249000],
    ['Thảm tập yoga chống trượt', 'Thể thao', 'Bề mặt bám tốt, cuộn gọn sau khi tập.', 279000],
    ['Bình nước thể thao 750ml', 'Thể thao', 'Nắp bật tiện dụng, phù hợp mang theo khi vận động.', 99000],
    ['Đồng hồ báo thức điện tử', 'Gia dụng', 'Màn hình dễ nhìn, có chức năng báo thức cơ bản.', 169000],
    ['Đèn ngủ cảm biến', 'Gia dụng', 'Tự bật trong môi trường tối, ánh sáng dịu.', 109000],
    ['Giấy vẽ sketch A4', 'Văn phòng phẩm', 'Bề mặt giấy phù hợp phác thảo và vẽ chì.', 55000],
    ['Ổ cắm điện có công tắc', 'Gia dụng', 'Nhiều ổ cắm, công tắc riêng và dây dài tiện dụng.', 179000],
    ['Ốp lưng điện thoại trong suốt', 'Phụ kiện', 'Chất liệu dẻo, ôm sát thân máy và hạn chế trầy xước.', 79000],
    ['Dây sạc USB-C bọc dù', 'Phụ kiện', 'Dây bền, hỗ trợ sạc và truyền dữ liệu.', 69000],
    ['Găng tay tập gym', 'Thể thao', 'Lòng bàn tay tăng độ bám, thoáng khí khi luyện tập.', 89000],
    ['Túi đựng mỹ phẩm du lịch', 'Thời trang', 'Nhiều ngăn nhỏ, dễ sắp xếp đồ cá nhân.', 149000],
  ].map(([name, category, description, price], i) => ({
    name, category, description, price, stock: 12 + ((i * 7) % 35),
  }));

  const products = [];
  for (let i = 0; i < catalog.length; i++) {
    const seller = sellers[i % sellers.length];
    const template = catalog[i];
    const imageList = sellerProductImages.get(seller.uid);
    const product = {
      ...template,
      sellerId: seller.uid,
      sellerName: seller.name,
      images: imageList.length ? [imageList[i % imageList.length]] : [],
      isActive: true,
      ratingAvg: i < 24 ? [5, 4, 5, 4, 4, 5][i % 6] : 0,
      ratingCount: i < 24 ? 1 : 0,
      createdAt: new Date(now - (catalog.length - i) * 3600000),
      seed: SEED,
    };
    const id = `seedv3-product-${String(i + 1).padStart(2, '0')}`;
    await createDoc('products', id, product);
    products.push({ id, ...product });
  }

  const postTemplates = [
    'Mình dùng {name} vài hôm nay, trải nghiệm ổn và đúng như phần mô tả.',
    'Đã nhận {name}, đóng gói cẩn thận. Shop phản hồi nhanh khi mình hỏi thông tin.',
    'Chia sẻ một món mình thấy hữu ích: {name}. Thiết kế tiện, dễ dùng hằng ngày.',
    'Mình chọn {name} cho gia đình, chất lượng trong tầm giá và giao hàng đúng hẹn.',
    'Sau một thời gian sử dụng {name}, mình thấy khá hài lòng. Có thể tham khảo nếu bạn đang cần.',
    'Shop tư vấn rõ ràng về {name}, sản phẩm nhận được giống thông tin đăng bán.',
    'Một lựa chọn gọn gàng cho góc làm việc: {name}. Mình thích phần thiết kế đơn giản.',
    'Mình đã mua {name} làm quà, người nhận dùng thử và phản hồi tốt.',
    'Sản phẩm {name} dễ sử dụng, đóng gói ổn và không gặp vấn đề khi nhận hàng.',
    'Cảm ơn shop đã hỗ trợ mình chọn {name}. Trải nghiệm mua hàng khá thuận tiện.',
  ];
  const posts = products.map((product, i) => [
    postTemplates[i % postTemplates.length].replaceAll('{name}', product.name),
    product,
  ]);
  for (let i = 0; i < posts.length; i++) {
    const buyer = authUsers[i % authUsers.length];
    const [text, product] = posts[i];
    await createDoc('posts', `seedv3-post-${String(i + 1).padStart(2, '0')}`, {
      authorId: buyer.uid,
      authorName: buyer.name,
      authorRole: 'buyer',
      text,
      imageUrl: product.images[0] ?? '',
      product: { id: product.id, name: product.name, price: product.price, image: product.images[0] ?? '' },
      likedBy: i % 3 === 0 ? [] : [authUsers[(i + 1) % authUsers.length].uid],
      createdAt: new Date(now - i * 3600000),
      seed: SEED,
    });
  }

  const statuses = ['done', 'shipping', 'pending', 'cancelled'];
  const donePairs = new Set();
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    const buyer = authUsers[i % authUsers.length];
    const status = statuses[i % statuses.length];
    const createdAt = new Date(now - (i + 2) * 86400000);
    const orderId = `seedv3-order-${String(i + 1).padStart(2, '0')}`;
    const statusHistory = [{ status: 'pending', at: createdAt }];
    if (status !== 'pending') statusHistory.push({ status: 'shipping', at: new Date(+createdAt + 3600000) });
    if (status === 'done') statusHistory.push({ status: 'done', at: new Date(+createdAt + 86400000) });
    if (status === 'cancelled') statusHistory.push({ status: 'cancelled', at: new Date(+createdAt + 3600000) });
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
      statusHistory,
      createdAt,
      updatedAt: status === 'done' ? new Date(+createdAt + 86400000) : new Date(+createdAt + 3600000),
      seed: SEED,
    });
    if (status === 'done') donePairs.add(`${product.id}_${buyer.uid}`);
  }

  // Mỗi sản phẩm nhận thêm lượt mua đã hoàn tất để đánh giá hợp lệ theo điều kiện của app.
  const REVIEW_COMMENTS = [
    'Sản phẩm đúng mô tả, đóng gói cẩn thận và giao hàng nhanh.',
    'Chất lượng tốt trong tầm giá, shop tư vấn nhiệt tình.',
    'Mình hài lòng với sản phẩm, sẽ tiếp tục ủng hộ shop.',
    'Hàng nhận được nguyên vẹn, dùng thử thấy tiện và dễ sử dụng.',
    'Đúng mẫu đã đặt, thời gian giao hàng hợp lý.',
    'Sản phẩm ổn, thông tin trên trang rõ ràng và chính xác.',
    'Shop phản hồi nhanh, sản phẩm được bọc kỹ khi giao.',
    'Dùng được một tuần vẫn ổn, mình thấy đáng tiền.',
    'Giao đúng hẹn, mẫu mã giống ảnh đăng bán.',
    'Mua lần hai vẫn hài lòng, sẽ giới thiệu cho bạn bè.',
    'Chất liệu ổn và dễ sử dụng, phù hợp nhu cầu hằng ngày.',
    'Đóng gói chắc chắn, không bị trầy xước khi vận chuyển.',
  ];
  const reviewRatings = [5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 5, 4];
  let reviewCount = 0;

  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    const extraBuyers = [authUsers[(i + 1) % authUsers.length], authUsers[(i + 2) % authUsers.length]];
    for (let j = 0; j < extraBuyers.length; j++) {
      const buyer = extraBuyers[j];
      const pair = `${product.id}_${buyer.uid}`;
      const days = i + j + 1;
      const orderAt = new Date(now - (days + 1) * 86400000);
      if (!donePairs.has(pair)) {
        const orderId = `seedv3-review-order-${String(i + 1).padStart(2, '0')}-${j + 1}`;
        await createDoc('orders', orderId, {
          buyerId: buyer.uid,
          buyerName: buyer.name,
          sellerId: product.sellerId,
          sellerName: product.sellerName,
          items: [{ productId: product.id, name: product.name, price: product.price, qty: 1 }],
          total: product.price,
          status: 'done',
          address: `${20 + i} Nguyễn Văn Linh, Hải Châu, Đà Nẵng`,
          phone: `09000000${String(i + 1).padStart(2, '0')}`,
          note: '',
          statusHistory: [
            { status: 'pending', at: orderAt },
            { status: 'shipping', at: new Date(+orderAt + 3600000) },
            { status: 'done', at: new Date(+orderAt + 86400000) },
          ],
          createdAt: orderAt,
          updatedAt: new Date(+orderAt + 86400000),
          seed: SEED,
        });
        donePairs.add(pair);
      }
      const created = await createDoc('reviews', pair, {
        productId: product.id,
        buyerId: buyer.uid,
        buyerName: buyer.name,
        rating: reviewRatings[(i + j) % reviewRatings.length],
        comment: REVIEW_COMMENTS[(i * 2 + j) % REVIEW_COMMENTS.length],
        createdAt: new Date(+orderAt + 86400000),
        updatedAt: new Date(+orderAt + 86400000),
        seed: SEED,
      });
      if (created) reviewCount++;
    }
  }

  // Điểm trung bình phải khớp đúng dữ liệu review thực tế, không cộng dồn ước lượng.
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
  let ratedProducts = 0;
  for (const product of products) {
    const total = totals.get(product.id);
    const ratingCount = total?.count ?? 0;
    const ratingAvg = ratingCount ? Math.round((total.sum / ratingCount) * 10) / 10 : 0;
    await patchDoc(`products/${product.id}`, { ratingAvg, ratingCount });
    if (ratingCount) ratedProducts++;
  }

  const notificationTexts = [
    ['Đơn hàng mới', ' vừa đặt mua '],
    ['Đơn hàng đang giao', ' đang được giao đến bạn: '],
    ['Khách đã nhận hàng', ' đã xác nhận nhận được '],
    ['Cập nhật đơn hàng', ' có cập nhật mới cho đơn '],
  ];
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    const buyer = authUsers[i % authUsers.length];
    const sellerNotification = notificationTexts[i % notificationTexts.length];
    await createDoc('notifications', `seedv3-notification-seller-${String(i + 1).padStart(2, '0')}`, {
      userId: product.sellerId,
      fromId: buyer.uid,
      fromName: buyer.name,
      refId: `seedv3-order-${String(i + 1).padStart(2, '0')}`,
      title: sellerNotification[0],
      body: `${buyer.name}${sellerNotification[1]}${product.name}`,
      type: 'order_seller',
      isRead: false,
      createdAt: new Date(now - i * 3600000),
      seed: SEED,
    });
    await createDoc('notifications', `seedv3-notification-buyer-${String(i + 1).padStart(2, '0')}`, {
      userId: buyer.uid,
      fromId: product.sellerId,
      fromName: product.sellerName,
      refId: `seedv3-order-${String(i + 1).padStart(2, '0')}`,
      title: 'Đơn hàng được cập nhật',
      body: `Shop ${product.sellerName} đã cập nhật đơn ${product.name}.`,
      type: 'order_buyer',
      isRead: i % 2 === 0,
      createdAt: new Date(now - i * 3600000),
      seed: SEED,
    });
  }

  const chatScripts = [
    [
      ['Chào shop, bình giữ nhiệt có màu khác không ạ?', 0, 0],
      ['Chào bạn, hiện shop còn màu bạc và xanh navy nhé.', 1, 2],
      ['Mình lấy màu xanh navy, đặt trên app rồi ạ.', 0, 7],
      ['Shop đã nhận đơn, sẽ gửi hàng trong hôm nay.', 1, 11],
      ['Shop cho mình xin mã vận chuyển khi gửi nhé.', 0, 19],
      ['Đơn đã bàn giao cho đơn vị vận chuyển rồi ạ.', 1, 26],
      ['Mình nhận hàng rồi, đóng gói chắc chắn lắm.', 0, 37],
      ['Cảm ơn bạn đã mua hàng, cần hỗ trợ cứ nhắn shop.', 1, 45],
    ],
    [
      ['Tai nghe này dùng được với laptop Windows không shop?', 0, 0],
      ['Dùng được bạn nhé, kết nối Bluetooth như với điện thoại.', 1, 3],
      ['Cảm ơn shop, mình vừa đặt hàng.', 0, 8],
      ['Shop cảm ơn bạn, đơn sẽ được đóng gói cẩn thận.', 1, 12],
      ['Shop kiểm tra giúp mình thời gian giao dự kiến nhé.', 0, 21],
      ['Dự kiến đơn tới trong 2-3 ngày làm việc bạn nhé.', 1, 29],
      ['Mình nhận được rồi, tai nghe kết nối tốt.', 0, 39],
      ['Cảm ơn bạn, chúc bạn có trải nghiệm tốt!', 1, 48],
    ],
    [
      ['Túi tote có đựng vừa laptop 14 inch không ạ?', 0, 0],
      ['Vừa nhé bạn, phần đáy túi khá rộng.', 1, 4],
      ['Shop chụp giúp mình màu be được không?', 0, 8],
      ['Mình gửi ảnh qua trang sản phẩm rồi nhé.', 1, 13],
      ['Màu thực tế đẹp, mình đặt một chiếc nhé.', 0, 23],
      ['Shop đã xác nhận đơn hàng của bạn rồi ạ.', 1, 31],
      ['Mình nhận đủ hàng rồi, cảm ơn shop.', 0, 42],
      ['Shop cảm ơn bạn đã tin tưởng ủng hộ.', 1, 52],
    ],
    [
      ['Đèn bàn có dùng cổng USB-C không shop?', 0, 0],
      ['Đèn dùng dây USB-C, shop tặng kèm dây trong hộp.', 1, 2],
      ['Thời gian bảo hành bao lâu vậy ạ?', 0, 6],
      ['Sản phẩm được bảo hành 6 tháng bạn nhé.', 1, 10],
      ['Nếu bóng đèn có vấn đề thì liên hệ bảo hành ở đâu?', 0, 20],
      ['Bạn nhắn trực tiếp tại đây, shop sẽ hỗ trợ trong giờ làm việc.', 1, 28],
      ['Mình đã nhận đèn, các mức sáng đều hoạt động tốt.', 0, 40],
      ['Cảm ơn bạn đã phản hồi, chúc bạn sử dụng tốt nhé.', 1, 50],
    ],
  ];

  for (let i = 0; i < chatScripts.length; i++) {
    const buyer = authUsers[i];
    const seller = sellers[(i + 1) % sellers.length];
    const chatId = [buyer.uid, seller.uid].sort().join('_');
    const script = chatScripts[i];
    const last = script[script.length - 1];
    const lastMessage = last[0];
    const updatedAt = new Date(now - last[2] * 60000);
    const chatData = {
      participants: [buyer.uid, seller.uid],
      names: { [buyer.uid]: buyer.name, [seller.uid]: seller.name },
      lastMessage,
      updatedAt,
      seed: SEED,
    };
    if (!await createDoc('chats', chatId, chatData)) {
      await patchDoc(`chats/${chatId}`, { lastMessage, updatedAt });
    }
    for (let j = 0; j < script.length; j++) {
      const [text, senderIndex, minutesAgo] = script[j];
      const sender = senderIndex === 0 ? buyer : seller;
      await createDoc(`chats/${chatId}/messages`, `seedv3-message-${String(i + 1).padStart(2, '0')}-${String(j + 1).padStart(2, '0')}`, {
        senderId: sender.uid,
        text,
        createdAt: new Date(now - minutesAgo * 60000),
        seed: SEED,
      });
    }
  }

  console.log('Seed bổ sung hoàn tất (không xóa dữ liệu hiện tại).');
  console.log(`Đã dùng ${authUsers.length} buyer và ${sellers.length} seller có sẵn, không tạo tài khoản mới.`);
  console.log(`Đã xử lý ${catalog.length} sản phẩm, ${posts.length} bài viết, ${products.length * 3} đơn hàng, ${reviewCount} đánh giá mới, ${ratedProducts} sản phẩm được tính lại điểm, ${products.length * 2} thông báo, 4 hội thoại và ${chatScripts.reduce((sum, script) => sum + script.length, 0)} tin nhắn seed-v3.`);
}

main().catch((error) => {
  console.error('Seed bổ sung thất bại:', error.message);
  process.exit(1);
});
