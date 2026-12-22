/** Đổi tên 4 tài khoản buyer demo và mọi bản sao tên đã lưu trong Firestore. */
import fs from 'node:fs';
import path from 'node:path';

const PROJECT = 'multiplatformproject';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const NEW_NAMES = {
  'seedv2.buyer1@shop-app-demo.com': 'Nguyễn Minh Anh',
  'seedv2.buyer2@shop-app-demo.com': 'Trần Quốc Bảo',
  'seedv2.buyer3@shop-app-demo.com': 'Lê Thu Hà',
  'seedv2.buyer4@shop-app-demo.com': 'Phạm Đức Huy',
};

// Tên cũ trong nội dung đã lưu (thông báo, tin nhắn…) — đổi độc lập với hồ sơ hiện tại.
const LEGACY_NAMES = [
  ['Demo Buyer 1', NEW_NAMES['seedv2.buyer1@shop-app-demo.com']],
  ['Demo Buyer 2', NEW_NAMES['seedv2.buyer2@shop-app-demo.com']],
  ['Demo Buyer 3', NEW_NAMES['seedv2.buyer3@shop-app-demo.com']],
  ['Demo Buyer 4', NEW_NAMES['seedv2.buyer4@shop-app-demo.com']],
];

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
    const url = `${BASE}/${collectionId}?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url, { headers: AUTH });
    if (!res.ok) throw new Error(`Read ${collectionId}: ${res.status}`);
    const body = await res.json();
    out.push(...(body.documents ?? []));
    pageToken = body.nextPageToken ?? '';
  } while (pageToken);
  return out;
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

const renameText = (text, oldNames) => {
  if (typeof text !== 'string') return text;
  return oldNames.reduce((acc, [oldName, newName]) => acc.split(oldName).join(newName), text);
};

console.log('Đọc hồ sơ người dùng…');
const users = await listCollection('users');
const targets = [];
for (const doc of users) {
  const email = dec(doc.fields?.email);
  const newName = NEW_NAMES[email];
  if (!newName) continue;
  targets.push({
    uid: doc.name.split('/').pop(),
    email,
    oldName: dec(doc.fields?.name) || '',
    newName,
  });
}
if (targets.length !== Object.keys(NEW_NAMES).length) {
  throw new Error(`Chỉ tìm thấy ${targets.length}/${Object.keys(NEW_NAMES).length} tài khoản demo; dừng để không đổi nhầm.`);
}

const nameByUid = new Map(targets.map((t) => [t.uid, t.newName]));
const oldToNew = [
  ...targets.filter((t) => t.oldName && t.oldName !== t.newName).map((t) => [t.oldName, t.newName]),
  ...LEGACY_NAMES,
];
const isDemoUid = (uid) => nameByUid.has(uid);

const stats = { users: 0, posts: 0, reviews: 0, orders: 0, notifications: 0, chats: 0 };

for (const target of targets) {
  if (target.oldName === target.newName) continue;
  await patchDoc(`users/${target.uid}`, { name: target.newName });
  stats.users++;
}

console.log('Cập nhật bài viết…');
for (const doc of await listCollection('posts')) {
  const fields = doc.fields ?? {};
  if (!isDemoUid(dec(fields.authorId))) continue;
  const current = dec(fields.authorName);
  const next = nameByUid.get(dec(fields.authorId));
  if (current === next) continue;
  await patchDoc(doc.name.split('/documents/')[1], { authorName: next });
  stats.posts++;
}

console.log('Cập nhật đánh giá…');
for (const doc of await listCollection('reviews')) {
  const fields = doc.fields ?? {};
  if (!isDemoUid(dec(fields.buyerId))) continue;
  const current = dec(fields.buyerName);
  const next = nameByUid.get(dec(fields.buyerId));
  if (current === next) continue;
  await patchDoc(doc.name.split('/documents/')[1], { buyerName: next });
  stats.reviews++;
}

console.log('Cập nhật đơn hàng…');
for (const doc of await listCollection('orders')) {
  const fields = doc.fields ?? {};
  if (!isDemoUid(dec(fields.buyerId))) continue;
  const current = dec(fields.buyerName);
  const next = nameByUid.get(dec(fields.buyerId));
  if (current === next) continue;
  await patchDoc(doc.name.split('/documents/')[1], { buyerName: next });
  stats.orders++;
}

console.log('Cập nhật thông báo…');
for (const doc of await listCollection('notifications')) {
  const fields = doc.fields ?? {};
  const fromId = dec(fields.fromId);
  const data = {};
  if (isDemoUid(fromId)) {
    const next = nameByUid.get(fromId);
    if (dec(fields.fromName) !== next) data.fromName = next;
  }
  const body = dec(fields.body);
  const nextBody = renameText(body, oldToNew);
  if (nextBody && nextBody !== body) data.body = nextBody;
  const title = dec(fields.title);
  const nextTitle = renameText(title, oldToNew);
  if (nextTitle && nextTitle !== title) data.title = nextTitle;
  if (!Object.keys(data).length) continue;
  await patchDoc(doc.name.split('/documents/')[1], data);
  stats.notifications++;
}

console.log('Cập nhật hội thoại…');
for (const doc of await listCollection('chats')) {
  const fields = doc.fields ?? {};
  const participants = dec(fields.participants) ?? [];
  if (!participants.some(isDemoUid)) continue;
  const names = { ...(dec(fields.names) ?? {}) };
  let changed = false;
  for (const uid of participants) {
    if (!isDemoUid(uid)) continue;
    if (names[uid] !== nameByUid.get(uid)) {
      names[uid] = nameByUid.get(uid);
      changed = true;
    }
  }
  if (!changed) continue;
  await patchDoc(doc.name.split('/documents/')[1], { names });
  stats.chats++;
}

console.log('Hoàn tất:', JSON.stringify(stats));
for (const target of targets) {
  console.log(`  ${target.email}: "${target.oldName}" → "${target.newName}"`);
}
