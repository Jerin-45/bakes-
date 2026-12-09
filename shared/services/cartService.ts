import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { requireFirestore } from '@shared/lib/firebase';
import type { CartItem } from '@shared/types';

export async function fetchUserCartItems(userId: string): Promise<CartItem[]> {
  const db = requireFirestore();
  const snap = await getDocs(collection(db, 'users', userId, 'cartItems'));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        productId: String(data.productId ?? d.id),
        quantity: Number(data.quantity ?? 0),
      };
    })
    .filter((item) => item.quantity > 0);
}

export async function upsertUserCartItem(
  userId: string,
  productId: string,
  quantity: number
): Promise<void> {
  const db = requireFirestore();
  const itemRef = doc(db, 'users', userId, 'cartItems', productId);
  if (quantity <= 0) {
    await deleteDoc(itemRef);
    return;
  }

  await setDoc(itemRef, {
    productId,
    quantity: Math.floor(quantity),
    updatedAt: new Date().toISOString(),
  });
}

export async function removeUserCartItem(userId: string, productId: string): Promise<void> {
  const db = requireFirestore();
  await deleteDoc(doc(db, 'users', userId, 'cartItems', productId));
}

export async function clearUserCartItems(userId: string): Promise<void> {
  const db = requireFirestore();
  const snap = await getDocs(collection(db, 'users', userId, 'cartItems'));
  if (snap.empty) return;

  const batch = writeBatch(db);
  for (const d of snap.docs) {
    batch.delete(d.ref);
  }
  await batch.commit();
}
