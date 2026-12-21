import {
  collection, doc, getDocs, onSnapshot, query, runTransaction, serverTimestamp, where,
} from 'firebase/firestore';
import { db } from './firebase';
import { Review, UserProfile } from '../types';

const reviewId = (productId: string, buyerId: string) => `${productId}_${buyerId}`;

export function listenReviews(productId: string, cb: (reviews: Review[]) => void) {
  const q = query(collection(db, 'reviews'), where('productId', '==', productId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Review));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(list);
    },
    (e) => console.warn('listenReviews', e.message)
  );
}

export function listenMyReview(productId: string, buyerId: string, cb: (r: Review | null) => void) {
  return onSnapshot(
    doc(db, 'reviews', reviewId(productId, buyerId)),
    (snap) => cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Review) : null),
    (e) => console.warn('listenMyReview', e.message)
  );
}

/** Người mua chỉ được đánh giá khi có đơn đã hoàn tất chứa sản phẩm này. */
export async function hasPurchased(buyerId: string, productId: string): Promise<boolean> {
  const q = query(
    collection(db, 'orders'),
    where('buyerId', '==', buyerId),
    where('status', '==', 'done')
  );
  const snap = await getDocs(q);
  return snap.docs.some((d) => {
    const items = d.data().items ?? [];
    return items.some((it: any) => it.productId === productId);
  });
}

type SubmitInput = {
  productId: string;
  buyer: UserProfile;
  rating: number;
  comment: string;
};

export async function submitReview({ productId, buyer, rating, comment }: SubmitInput) {
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    throw new Error('Chọn số sao từ 1 đến 5');
  }

  const allowed = await hasPurchased(buyer.uid, productId);
  if (!allowed) throw new Error('Bạn chỉ có thể đánh giá sau khi đã nhận hàng');

  const rRef = doc(db, 'reviews', reviewId(productId, buyer.uid));
  const pRef = doc(db, 'products', productId);

  await runTransaction(db, async (tx) => {
    const [rSnap, pSnap] = await Promise.all([tx.get(rRef), tx.get(pRef)]);
    if (!pSnap.exists()) throw new Error('Sản phẩm không còn tồn tại');

    const prev = rSnap.data();
    const count = Number(pSnap.data().ratingCount ?? 0);
    const avg = Number(pSnap.data().ratingAvg ?? 0);

    const nextCount = prev ? count : count + 1;
    const nextAvg = prev
      ? nextCount > 0
        ? (avg * count - Number(prev.rating ?? 0) + rating) / nextCount
        : rating
      : (avg * count + rating) / Math.max(1, nextCount);

    tx.set(
      rRef,
      {
        productId,
        buyerId: buyer.uid,
        buyerName: buyer.name,
        rating,
        comment: comment.trim(),
        createdAt: prev?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.update(pRef, {
      ratingCount: nextCount,
      ratingAvg: Math.round(nextAvg * 10) / 10,
    });
  });
}
