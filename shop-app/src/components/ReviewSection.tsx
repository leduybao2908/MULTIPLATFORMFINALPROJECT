import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { can } from '../utils/permissions';
import { listenReviews, hasPurchased, submitReview } from '../service/reviewService';
import { formatTimeAgo } from '../utils/format';
import { notify } from '../utils/dialog';
import AppInput from './AppInput';
import AppButton from './AppButton';
import { Review } from '../types';
import { COLORS, RADIUS, SPACING, TYPO, webCursor } from '../theme';

type Props = {
  productId: string;
  sellerId: string;
};

const STAR = '#B4791F';

export default function ReviewSection({ productId, sellerId }: Props) {
  const { user, role } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState<{ rating: number | null; comment: string | null }>({
    rating: null,
    comment: null,
  });
  // Kết quả kiểm tra quyền đánh giá, gắn với cặp (uid, productId) để tự vô hiệu khi đổi
  const [check, setCheck] = useState<{ key: string; result: 'yes' | 'no' } | null>(null);

  useEffect(() => {
    const unsub = listenReviews(productId, setReviews);
    return unsub;
  }, [productId]);

  const mine = user ? reviews.find((r) => r.buyerId === user.uid) : undefined;

  const uid = user?.uid;
  const canReview = !!uid && uid !== sellerId && can.buy(role);
  const checkKey = uid && canReview ? `${uid}:${productId}` : '';

  useEffect(() => {
    if (!uid || !canReview) return;
    let alive = true;
    const key = `${uid}:${productId}`;
    hasPurchased(uid, productId)
      .then((ok: boolean) => {
        if (alive) setCheck({ key, result: ok ? 'yes' : 'no' });
      })
      .catch(() => {
        if (alive) setCheck({ key, result: 'no' });
      });
    return () => {
      alive = false;
    };
  }, [uid, productId, canReview]);

  // Draft người dùng đang nhập ưu tiên hơn đánh giá cũ đã lưu
  const rating = draft.rating ?? mine?.rating ?? 5;
  const comment = draft.comment ?? mine?.comment ?? '';
  const result = check && check.key === checkKey ? check.result : null;
  const eligible = canReview && result === 'yes';
  const checking = !!checkKey && result === null;

  const avg = useMemo(() => {
    if (!reviews.length) return 0;
    return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  }, [reviews]);

  const submit = async () => {
    if (!user) return;
    try {
      setSaving(true);
      await submitReview({ productId, buyer: user, rating, comment });
      notify(mine ? 'Đã cập nhật đánh giá' : 'Cảm ơn đánh giá của bạn');
    } catch (e: any) {
      notify('Không gửi được đánh giá', e.message);
    } finally {
      setSaving(false);
    }
  };

  const visible = showAll ? reviews : reviews.slice(0, 5);

  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <Text style={styles.title}>Đánh giá</Text>
        {reviews.length > 0 && (
          <View style={styles.avgRow}>
            <Ionicons name="star" size={13} color={STAR} />
            <Text style={styles.avg}>{avg.toFixed(1)}</Text>
            <Text style={styles.count}>· {reviews.length}</Text>
          </View>
        )}
      </View>

      {eligible && (
        <View style={styles.form}>
          <Text style={styles.formLabel}>{mine ? 'Đánh giá của bạn' : 'Viết đánh giá'}</Text>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => setDraft((d) => ({ ...d, rating: n }))}
                hitSlop={6}
                style={({ pressed }: any) => [webCursor, pressed && { transform: [{ scale: 0.9 }] }]}
                accessibilityLabel={`${n} sao`}
              >
                <Ionicons
                  name={n <= rating ? 'star' : 'star-outline'}
                  size={24}
                  color={n <= rating ? STAR : COLORS.borderStrong}
                />
              </Pressable>
            ))}
          </View>
          <AppInput
            placeholder="Chia sẻ cảm nhận về sản phẩm (tùy chọn)"
            value={comment}
            onChangeText={(v) => setDraft((d) => ({ ...d, comment: v }))}
            multiline
            style={{ minHeight: 68, textAlignVertical: 'top' }}
          />
          <AppButton
            title={mine ? 'Cập nhật đánh giá' : 'Gửi đánh giá'}
            size="sm"
            onPress={submit}
            loading={saving}
            style={{ alignSelf: 'flex-start', paddingHorizontal: 16, marginVertical: 0 }}
          />
        </View>
      )}

      {!eligible && !checking && user && user.uid !== sellerId && (
        <Text style={styles.hint}>Chỉ người đã nhận hàng mới có thể đánh giá sản phẩm này.</Text>
      )}

      {reviews.length === 0 ? (
        <Text style={styles.hint}>Chưa có đánh giá nào. Hãy là người đầu tiên.</Text>
      ) : (
        <>
          {visible.map((r) => (
            <View key={r.id} style={styles.item}>
              <View style={styles.itemTop}>
                <Text style={styles.buyer} numberOfLines={1}>{r.buyerName}</Text>
                <Text style={styles.time}>{formatTimeAgo(r.createdAt)}</Text>
              </View>
              <View style={styles.starsSmall}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Ionicons
                    key={n}
                    name={n <= r.rating ? 'star' : 'star-outline'}
                    size={11}
                    color={n <= r.rating ? STAR : COLORS.borderStrong}
                  />
                ))}
              </View>
              {!!r.comment && <Text style={styles.comment}>{r.comment}</Text>}
            </View>
          ))}
          {reviews.length > 5 && (
            <Pressable onPress={() => setShowAll((v) => !v)} style={webCursor}>
              <Text style={styles.more}>
                {showAll ? 'Thu gọn' : `Xem tất cả ${reviews.length} đánh giá`}
              </Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  title: { ...TYPO.sectionLabel },
  avgRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  avg: { fontSize: 12.5, fontWeight: '800', color: COLORS.text, ...TYPO.numeric },
  count: { ...TYPO.meta, fontSize: 11.5 },
  form: {
    marginTop: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  formLabel: { ...TYPO.sectionLabel, fontSize: 9.5, marginBottom: 8 },
  starRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  hint: { ...TYPO.meta, fontSize: 12.5, marginTop: 8, lineHeight: 18 },
  item: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  buyer: { ...TYPO.body, fontSize: 13, fontWeight: '700', flex: 1, letterSpacing: -0.1 },
  time: { ...TYPO.meta, fontSize: 10.5 },
  starsSmall: { flexDirection: 'row', gap: 1, marginTop: 3 },
  comment: { ...TYPO.body, fontSize: 13.5, lineHeight: 19, color: COLORS.textSecondary, marginTop: 6 },
  more: { ...TYPO.body, fontSize: 12.5, fontWeight: '700', color: COLORS.text, marginTop: 12 },
});
