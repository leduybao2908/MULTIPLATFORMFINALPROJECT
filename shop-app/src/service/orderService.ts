import {
  collection, doc, runTransaction, onSnapshot, query, where, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { buildNotification } from './notificationService';
import { Order, OrderStatus, Product, UserProfile } from '../types';

type BuyLine = { productId: string; qty: number };

type PlaceInput = {
  buyer: UserProfile;
  lines: BuyLine[];
  address: string;
  phone: string;
  note: string;
};

type PlaceSingleInput = {
  buyer: UserProfile;
  product: Product;
  qty: number;
  address: string;
  phone: string;
  note: string;
};

/**
 * Đặt nhiều sản phẩm cùng lúc. Đơn được tách theo người bán vì mỗi đơn chỉ có
 * duy nhất một người bán xử lý trạng thái giao hàng.
 */
export async function placeOrders({ buyer, lines, address, phone, note }: PlaceInput) {
  if (!lines.length) throw new Error('Giỏ hàng đang trống');

  await runTransaction(db, async (tx) => {
    // Đọc toàn bộ sản phẩm trước khi ghi (bắt buộc của Firestore transaction)
    const snaps = await Promise.all(
      lines.map((l) => tx.get(doc(db, 'products', l.productId)))
    );

    type Group = {
      sellerId: string;
      sellerName: string;
      items: { productId: string; name: string; price: number; qty: number }[];
      total: number;
      notifications: { title: string; body: string }[];
    };
    const groups = new Map<string, Group>();

    // 1) Kiểm tra hợp lệ và gom sản phẩm theo người bán
    snaps.forEach((snap, i) => {
      const line = lines[i];
      const p = snap.data();

      if (!snap.exists() || !p || !p.isActive) throw new Error('Sản phẩm không còn được bán');
      if (p.sellerId === buyer.uid) throw new Error('Bạn không thể mua sản phẩm của chính mình');
      if (p.stock < line.qty) {
        throw new Error(
          p.stock > 0
            ? `"${p.name}" chỉ còn ${p.stock} sản phẩm trong kho`
            : `"${p.name}" đã hết hàng`
        );
      }

      const item = { productId: snap.id, name: p.name, price: p.price, qty: line.qty };
      const group = groups.get(p.sellerId);
      if (group) {
        group.items.push(item);
        group.total += p.price * line.qty;
        group.notifications.push({
          title: `${line.qty} x ${p.name}`,
          body: '',
        });
      } else {
        groups.set(p.sellerId, {
          sellerId: p.sellerId,
          sellerName: p.sellerName,
          items: [item],
          total: p.price * line.qty,
          notifications: [{ title: `${line.qty} x ${p.name}`, body: '' }],
        });
      }
    });

    // 2) Trừ kho
    snaps.forEach((snap, i) => {
      const p = snap.data();
      if (!p) return;
      tx.update(snap.ref, { stock: p.stock - lines[i].qty });
    });

    // 3) Mỗi người bán một đơn + một thông báo
    const now = new Date();
    groups.forEach((g) => {
      const orderRef = doc(collection(db, 'orders'));
      const notifRef = doc(collection(db, 'notifications'));
      const summary = g.notifications.map((n) => n.title).join(', ');

      tx.set(orderRef, {
        buyerId: buyer.uid,
        buyerName: buyer.name,
        sellerId: g.sellerId,
        sellerName: g.sellerName,
        items: g.items,
        total: g.total,
        status: 'pending',
        address,
        phone,
        note,
        statusHistory: [{ status: 'pending', at: now }],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(
        notifRef,
        buildNotification(
          g.sellerId,
          'Có đơn hàng mới',
          `${buyer.name} đặt ${summary}`,
          'order_seller',
          { fromName: buyer.name, refId: orderRef.id }
        )
      );
    });
  });
}

/** Đặt một sản phẩm ngay từ trang chi tiết (giữ luồng Mua ngay). */
export async function placeOrder({ buyer, product, qty, address, phone, note }: PlaceSingleInput) {
  await placeOrders({
    buyer,
    lines: [{ productId: product.id, qty }],
    address,
    phone,
    note,
  });
}

// Người bán: pending -> shipping | cancelled. Người mua: shipping -> done.
export async function updateOrderStatus(order: Order, status: OrderStatus, actor: UserProfile) {
  const orderRef = doc(db, 'orders', order.id);
  const notifRef = doc(collection(db, 'notifications'));
  const byBuyer = actor.uid === order.buyerId;
  const code = '#' + order.id.slice(-6).toUpperCase();
  const itemName = order.items[0]?.name ?? 'sản phẩm';

  const messages: Record<string, { title: string; body: string }> = {
    shipping: { title: 'Đơn hàng đang được giao', body: `Đơn ${code} (${itemName}) đã được người bán gửi đi.` },
    cancelled: { title: 'Đơn hàng bị từ chối', body: `Người bán đã từ chối đơn ${code} (${itemName}).` },
    done: { title: 'Khách đã nhận hàng', body: `${order.buyerName} xác nhận đã nhận đơn ${code}.` },
  };
  const msg = messages[status];

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    const cur = snap.data();
    if (!cur) throw new Error('Đơn hàng không tồn tại');

    const valid =
      (cur.status === 'pending' && (status === 'shipping' || status === 'cancelled')) ||
      (cur.status === 'shipping' && status === 'done');
    if (!valid) throw new Error('Đơn hàng đã được cập nhật trước đó, vui lòng thử lại');

    const productSnaps = [];
    if (status === 'cancelled') {
      for (const it of order.items) {
        productSnaps.push({ it, snap: await tx.get(doc(db, 'products', it.productId)) });
      }
    }

    const history = Array.isArray(cur.statusHistory) ? cur.statusHistory : [];
    tx.update(orderRef, {
      status,
      statusHistory: [...history, { status, at: new Date() }],
      updatedAt: serverTimestamp(),
    });

    // Từ chối đơn thì hoàn lại kho
    for (const { it, snap: ps } of productSnaps) {
      if (ps.exists()) tx.update(ps.ref, { stock: (ps.data().stock ?? 0) + it.qty });
    }

    tx.set(
      notifRef,
      buildNotification(
        byBuyer ? order.sellerId : order.buyerId,
        msg.title,
        msg.body,
        byBuyer ? 'order_seller' : 'order_buyer',
        { fromName: actor.name, refId: order.id }
      )
    );
  });
}

function listenOrders(
  field: 'buyerId' | 'sellerId', uid: string, cb: (orders: Order[]) => void
) {
  const q = query(collection(db, 'orders'), where(field, '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
      list.sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now())
      );
      cb(list);
    },
    (e) => console.warn('listenOrders', e.message)
  );
}

export const listenBuyerOrders = (uid: string, cb: (o: Order[]) => void) =>
  listenOrders('buyerId', uid, cb);

export const listenSellerOrders = (uid: string, cb: (o: Order[]) => void) =>
  listenOrders('sellerId', uid, cb);

