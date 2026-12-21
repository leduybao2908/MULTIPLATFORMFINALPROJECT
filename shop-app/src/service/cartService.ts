import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { CartItem } from '../types';

type StoredItem = { productId: string; qty: number };

const cartRef = (uid: string) => doc(db, 'carts', uid);

const sanitize = (items: StoredItem[] | undefined): StoredItem[] =>
  (items ?? [])
    .filter((it) => it && typeof it.productId === 'string')
    .map((it) => ({ productId: it.productId, qty: Math.max(1, Math.floor(Number(it.qty) || 1)) }));

export function listenCart(uid: string, cb: (items: CartItem[]) => void) {
  return onSnapshot(
    cartRef(uid),
    (snap) => {
      const data = snap.data();
      cb(sanitize(data?.items as StoredItem[]));
    },
    (e) => console.warn('listenCart', e.message)
  );
}

export async function addToCart(uid: string, productId: string, qty = 1, maxStock = 999) {
  const ref = cartRef(uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const items = sanitize(snap.data()?.items as StoredItem[]);
    const found = items.find((it) => it.productId === productId);
    const limit = Math.max(1, maxStock);
    const next = Math.min(limit, (found?.qty ?? 0) + Math.max(1, Math.floor(qty)));

    if (found) found.qty = next;
    else items.push({ productId, qty: next });

    tx.set(
      ref,
      { uid, items, updatedAt: serverTimestamp() },
      { merge: true }
    );
  });
}

export async function setItemQty(uid: string, productId: string, qty: number) {
  const ref = cartRef(uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const items = sanitize(snap.data()?.items as StoredItem[]);
    const found = items.find((it) => it.productId === productId);
    if (found) found.qty = Math.max(1, Math.floor(qty));
    tx.set(ref, { uid, items, updatedAt: serverTimestamp() }, { merge: true });
  });
}

export async function removeCartItem(uid: string, productId: string) {
  const ref = cartRef(uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const items = sanitize(snap.data()?.items as StoredItem[]).filter(
      (it) => it.productId !== productId
    );
    tx.set(ref, { uid, items, updatedAt: serverTimestamp() }, { merge: true });
  });
}

export const clearCart = (uid: string) =>
  runTransaction(db, async (tx) => {
    tx.set(cartRef(uid), { uid, items: [], updatedAt: serverTimestamp() }, { merge: true });
  });
