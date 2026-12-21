import {
  collection, addDoc, query, orderBy, limit, onSnapshot, startAfter,
  getDocs, doc, updateDoc, deleteDoc, arrayUnion, arrayRemove, serverTimestamp,
  type QueryDocumentSnapshot, type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import { Post, PostProduct } from '../types';

export const POSTS_PAGE_SIZE = 20;

type PostDoc = QueryDocumentSnapshot<DocumentData>;

const toPost = (d: PostDoc) =>
  ({
    id: d.id,
    ...d.data(),
    likedBy: d.data().likedBy ?? [],
  } as Post);

const postsQuery = (pageSize: number) =>
  query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(pageSize));

export function listenPosts(cb: (posts: Post[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    postsQuery(POSTS_PAGE_SIZE),
    (snap) => cb(snap.docs.map(toPost)),
    onError
  );
}

/** Tải trang kế tiếp; trả về danh sách mới và trả trang rỗng nếu đã hết. */
export async function fetchMorePosts(cursor: PostDoc | null) {
  const q = cursor ? query(postsQuery(POSTS_PAGE_SIZE), startAfter(cursor)) : postsQuery(POSTS_PAGE_SIZE);
  const snap = await getDocs(q);
  return { posts: snap.docs.map(toPost), cursor: snap.docs[snap.docs.length - 1] ?? null };
}

export async function createPost(data: Omit<Post, 'id' | 'createdAt' | 'editedAt'>) {
  await addDoc(collection(db, 'posts'), { ...data, createdAt: serverTimestamp() });
}

export const updatePost = (
  postId: string,
  data: { text: string; imageUrl: string; product: PostProduct | null }
) => updateDoc(doc(db, 'posts', postId), { ...data, editedAt: serverTimestamp() });

export const toggleLike = (postId: string, uid: string, liked: boolean) =>
  updateDoc(doc(db, 'posts', postId), {
    likedBy: liked ? arrayRemove(uid) : arrayUnion(uid),
  });

export const deletePost = (postId: string) => deleteDoc(doc(db, 'posts', postId));
