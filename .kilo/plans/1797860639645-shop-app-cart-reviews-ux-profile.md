# Kế hoạch: Bổ sung Giỏ hàng → Lọc/Sắp xếp → Sửa lỗi UX → Hồ sơ & Gian hàng

Thứ tự thực hiện đúng thứ tự user yêu cầu: **A (chức năng mua sắm) → B (giao diện/UX) → C (hồ sơ & người bán)**.

## Bối cảnh hiện trạng (đã kiểm chứng)

- Không có file Firestore rules trong repo (`firebase.json`/`firestore.rules`/indexes đều không có) → mọi thay đổi schema phải kèm ghi chú rules/index deploy thủ công trên Firebase Console.
- `src/service/productService.ts:9` `clean()` **bỏ mất** `createdAt`/`updatedAt` → muốn sắp xếp "Mới nhất" phải giữ `createdAt` dạng millis.
- `src/service/orderService.ts:17` `placeOrder` hiện chỉ nhận 1 `product` + `qty`, tạo 1 order gắn 1 `sellerId`.
- `src/service/imageService.ts:7` dùng `ImageManipulator.manipulate(uri)` + base64 cho **mọi** platform; trên web chỉ chạy tốt với URI do trình duyệt cấp dạng blob/data — đường an toàn là lấy `asset.base64` trực tiếp từ picker khi web.
- `src/components/LoginRequired.tsx:21` `navigation.navigate('Account')` chỉ nhảy vào tab Account (màn mặc định), không mở màn Login.
- Sản phẩm/đơn/chat đều đã có service listener realtime → tái dùng pattern, không đổi kiến trúc.

## Quyết định đã chốt với user

| Vấn đề | Quyết định |
| --- | --- |
| Lưu giỏ hàng | Firestore `carts/{uid}` |
| "Mua ngay" | Giữ song song với giỏ hàng, dùng chung màn Checkout |
| Điều kiện đánh giá | Chỉ buyer có order `done` chứa sản phẩm, 1 đánh giá/sản phẩm |
| Sắp xếp | Giá ↑/↓, Mới nhất, Tên A→Z (client-side) |
| Sửa hồ sơ | Tên + SĐT + Ảnh đại diện |
| Gian hàng người bán | Có, thêm `SellerProfileScreen` |

---

## Phần A — Chức năng mua sắm

### A1. Kiểu dữ liệu & service giỏ hàng

1. `src/types/index.ts`:
   - `Product` thêm `createdAtMs?: number` (millis) — giữ tương thích với dữ liệu cũ.
   - Thêm `CartItem { productId: string; qty: number; addedAt?: any }`, `Cart { items: CartItem[] }`.
   - `Product` thêm `ratingAvg?: number`, `ratingCount?: number`.
   - Thêm `Review { id: string; productId: string; buyerId: string; buyerName: string; rating: number; comment: string; createdAt?: any }`.
   - `Order` thêm `statusHistory?: { status: OrderStatus; at: any }[]`.
2. Tạo `src/service/cartService.ts`:
   - `listenCart(uid, cb)` → `onSnapshot(doc(db,'carts',uid))`, trả `CartItem[]` (rỗng nếu chưa có).
   - `addToCart(uid, productId, qty, maxStock)` dùng `runTransaction` đọc `carts/{uid}` → merge item (cộng dồn, clamp `>=1` và `<= maxStock`), ghi lại toàn bộ `items`.
   - `setItemQty(uid, productId, qty)`, `removeItem(uid, productId)`, `clearCart(uid)` (cùng kiểu transaction).
   - Tất cả ném lỗi tiếng Việt rõ ràng (vd. "Chỉ còn N sản phẩm").
3. Bật `createdAt` trong `src/service/productService.ts`: `clean()` map `createdAt?.toMillis?.()` → `createdAtMs`, vẫn loại 2 field Timestamp khỏi object truyền navigation.

### A2. Nút "Thêm vào giỏ" và màn Giỏ hàng

1. `src/screens/shop/ProductDetailScreen.tsx`: thêm stepper số lượng + `AppButton "Thêm vào giỏ"` (outline) cạnh "Mua ngay"; guest → notify + điều hướng Login; owner → ẩn; sold out → disable.
2. Tạo `src/screens/shop/CartScreen.tsx`:
   - Nghe song song `listenCart` + `listenProducts` (một listener duy nhất), join theo `productId`.
   - Xử lý item mồ côi (sản phẩm đã xóa/`isActive=false`): hiện cảnh báo "không còn bán" + nút xóa.
   - Cảnh báo khi `qty > stock`, tự clamp và báo.
   - Stepper +/- (dùng lại style của `CheckoutScreen`), dòng tạm tính theo tổng, nút "Đặt hàng (N sản phẩm)" → `navigation.navigate('Checkout', { fromCart: true })`.
   - Empty state khi giỏ rỗng.
3. `src/navigation/ShopStack.tsx`: thêm route `Cart` (title "Giỏ hàng") và `SellerProfile` (A7 sẽ dùng).
4. Badge giỏ hàng: trong `ProductListScreen` `headerRight` của `ShopStack` (đặt ở `ShopStack` screenOptions cho `ProductList`) render icon `cart-outline` + số lượng, subscribe `useCartCount` (hook nhỏ đặt trong `cartService.ts` hoặc `src/utils/` dùng lại `listenCart`).

### A3. Checkout đa sản phẩm (gom theo người bán)

1. Refactor `src/service/orderService.ts`:
   - `placeOrder({ buyer, items: {productId, qty}[], address, phone, note })` — một `runTransaction`: đọc tất cả product, validate tồn kho/`isActive`/không tự mua, trừ kho, gom item **theo `sellerId`**, tạo **mỗi người bán 1 order** (mỗi order có `items`, `total` riêng) + 1 notification/người bán, và `statusHistory: [{status:'pending', at: serverTimestamp()}]`.
   - Giữ wrapper `placeOrderSingle({buyer, product, qty, ...})` cho "Mua ngay" để `ProductDetailScreen` không phải đổi hành vi.
   - Lý do gom theo seller: màn `SellerOrdersScreen` query `where('sellerId','==',uid)` và luồng trạng thái chỉ có 1 seller/đơn.
2. `src/screens/shop/CheckoutScreen.tsx`: nhận 2 dạng params — `{ product }` (mua ngay) hoặc `{ fromCart: true }` (đọc giỏ). Danh sách item hiển thị nhiều dòng, tổng = Σ giá×qty. Sau khi đặt thành công: `clearCart(uid)` nếu `fromCart`, rồi điều hướng MyOrders.
3. `updateOrderStatus` thêm `statusHistory: arrayUnion({status, at: serverTimestamp()})`.

### A4. Đánh giá sản phẩm

1. Tạo `src/service/reviewService.ts`:
   - `listenReviews(productId, cb)` → query `reviews where productId == X` (sort client-side theo `createdAt` desc; tránh cần composite index).
   - `submitReview({ productId, buyer, rating, comment })` trong `runTransaction`:
     - Đọc `reviews/{productId}_{buyerId}` → đã tồn tại thì **cập nhật** (cho phép sửa đánh giá).
     - Đọc `products/{productId}` → tính lại `ratingAvg` (làm tròn 1 chữ số) và `ratingCount` bằng cách đọc toàn bộ review? **Không** — dùng delta: nếu tạo mới `count+1` và `avg = (avg*count + rating)/(count+1)`; nếu sửa `avg = (avg*count - old + rating)/count`.
   - `canReview(uid, productId)` → query `orders where buyerId == uid and status == 'done'` rồi kiểm tra `items[].productId` (**cần composite index** `buyerId ASC, status ASC` — ghi chú deploy).
2. `ProductDetailScreen`: khối "Đánh giá" = điểm trung bình + số lượng + danh sách review (giới hạn 5, "Xem tất cả" mở modal/route nếu cần) + form 5 sao + ô bình luận cho buyer đủ điều kiện (nếu đã có review → chế độ sửa).
3. Hiển thị sao ở `ProductListScreen` card (⭐ avg + count) và trên trang gian hàng.

### A5. Sắp xếp

1. `ProductListScreen`: thêm hàng chip/segmented "Phổ biến (mặc định) | Giá ↑ | Giá ↓ | Mới nhất | A→Z" (component nhỏ `SortBar` đặt cùng chỗ `FilterTabs`, không sửa `FilterTabs` để tránh ảnh hưởng MyOrders/SellerOrders).
2. Sort trong `useMemo` trên `data` đã lọc: giá dùng `price`, mới nhất dùng `createdAtMs ?? 0`, A→Z dùng `norm(name)` (dùng lại hàm `norm` sẵn có).

**Nghiệm thu A:** thêm 2 sản phẩm khác người bán vào giỏ → đặt hàng tạo 2 order (mỗi seller 1) + trừ kho đúng; buyer mua xong, seller chuyển `shipping`, buyer bấm "Đã nhận hàng" → form đánh giá xuất hiện, gửi xong `products.ratingAvg/ratingCount` cập nhật, gửi lần 2 là sửa chứ không nhân đôi.

---

## Phần B — Sửa lỗi giao diện/UX

### B1. Chọn ảnh trên web (lỗi chặn chức năng)

`src/service/imageService.ts`:
- Tách `toDataUriNative(uri)` (giữ `ImageManipulator` + `resize({width:720})` + JPEG 0.5).
- Thêm nhánh `Platform.OS === 'web'`: gọi `launchImageLibraryAsync({ mediaTypes:['images'], base64:true, quality:0.7, allowsMultipleSelection, selectionLimit })` và ghép `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` — **không** gọi `requestMediaLibraryPermissionsAsync` trên web (no-op) và **không** gọi `ImageManipulator` cho blob URI.
- Trả lỗi rõ nếu `asset.base64` rỗng ("Trình duyệt không trả về dữ liệu ảnh, thử ảnh khác").
- Kiểm tra `AddProductScreen`/`CreatePostScreen` vẫn dùng `pickImages` không đổi chữ ký.

### B2. Điều hướng từ thông báo

`src/screens/notifications/Notificationscreen.tsx`:
- `order_seller`/`order_buyer`: truyền `{ focusOrderId: n.refId }` sang `SellerOrders`/`MyOrders`.
- `MyOrdersScreen`/`SellerOrdersScreen`: nhận `route.params?.focusOrderId`, `FlatList` `scrollToIndex` (đã sort theo createdAt; dùng `onScrollToIndexFailed` fallback) và `OrderCard` nhận `highlight` để tô viền.
- Thêm nhánh `seller_approved` → navigate `Account`/`Profile`; `seller_rejected` → `Profile` (hiện banner).
- `src/components/LoginRequired.tsx`: đổi `navigate('Account')` → `navigate('Account', { screen: 'Login' })`.

### B3. Trạng thái tải & lỗi

1. Tạo `src/components/Skeleton.tsx` (shimmer nhẹ bằng `Animated`, chỉ dùng `opacity`): `SkeletonCard`, `SkeletonRow`.
2. Thay `ActivityIndicator` toàn màn hình ở `ProductListScreen`, `SocialFeedScreen`, `MyOrdersScreen`, `Notificationscreen` bằng skeleton lần tải đầu (vẫn giữ `ActivityIndicator` cho thao tác nút).
3. Bắt lỗi listener: truyền `onError` vào `listenProducts`/`listenOrders` → hiển thị `EmptyState` "Không tải được dữ liệu" + nút "Thử lại" (re-mount listener qua `reloadKey` state).

### B4. Tải thêm bài viết (giới hạn 50 hiện tại)

- `postService.listenPosts` hiện `limit(50)`. Thêm `loadMorePosts()` dùng `startAfter(lastDoc)` + state `posts` merge; `SocialFeedScreen` `onEndReached` + footer loading. (Phân trang sản phẩm: **ngoài phạm vi đợt này** vì lọc/sắp xếp đang client-side.)

**Nghiệm thu B:** trên web, thêm sản phẩm với ảnh từ thư viện thành công; bấm thông báo đơn hàng nhảy đúng thẻ đơn và tô sáng; kill mạng → thấy trạng thái lỗi + thử lại được.

---

## Phần C — Hồ sơ & người bán

### C1. Sửa hồ sơ cá nhân

1. Tạo `src/screens/account/EditProfileScreen.tsx`: form Tên + SĐT + ảnh đại diện (`pickImages(1)` → 1 data URI), preview, nút Lưu.
   - Lưu: `updateDoc(doc(db,'users',uid), { name, phone, avatar })` + `updateProfile(auth.currentUser, { displayName: name, photoURL: avatar })` (bọc try/catch riêng cho `updateProfile` để lỗi không chặn).
   - Validate: tên không rỗng; SĐT `^\d{9,11}$` nếu có nhập; cảnh báo dung lượng như `AddProductScreen` (>850KB).
2. `src/components/Avatar.tsx`: thêm prop `uri?: string`, render `Image` (bo tròn) nếu có, fallback chữ cái hiện tại.
3. Truyền `uri` tại: `ProfileScreen`, `SocialFeedScreen` composer, `CreatePostScreen` header, `ChatListScreen`/`ChatRoomScreen` (lấy từ `names` nếu có, ngược lại giữ chữ cái — **không** thêm field mới vào `chats`).
4. `AccountStack`: thêm route `EditProfile` (title "Chỉnh sửa hồ sơ") + `MenuRow` trong `ProfileScreen`. Đổi email/mật khẩu: **ngoài phạm vi**.

### C2. Trang gian hàng người bán

1. Tạo `src/screens/shop/SellerProfileScreen.tsx` (`route.params: { sellerId, sellerName }`):
   - `listenProducts` lọc `sellerId`, grid tái dùng style card của `ProductListScreen` (trích card thành `src/components/ProductCard.tsx` để dùng chung, tránh copy-paste 2 nơi).
   - Header: `Avatar` + tên + số sản phẩm + nút "Nhắn tin" (`can.chat`, guest → Login).
2. `ShopStack`: đăng ký `SellerProfile`.
3. `ProductDetailScreen`: dòng "Người bán: X" thành `Pressable` → `SellerProfile`; `PostCard` avatar/tên tác giả (khi `authorRole === 'seller'`) → cùng route (optional, chỉ nếu không phá layout).

### C3. Dòng thời gian trạng thái đơn

`src/components/OrderCard.tsx`: khối timeline dọc 4 bước `pending → shipping → (done | cancelled)`:
- Nguồn: `order.statusHistory` nếu có; nếu không (đơn cũ) suy ra `[{status:'pending', at: createdAt}]` + `[{status: order.status, at: updatedAt}]` và ẩn mốc thiếu.
- Bước đã qua tô `COLORS.primary`, bước hiện tại tô theo `ORDER_STATUS`, bước chưa tới xám.

**Nghiệm thu C:** đổi tên/SĐT/ảnh → hiển thị ngay ở Profile và SocialFeed; mở gian hàng từ ProductDetail thấy đúng sản phẩm của seller đó + nhắn tin được; đơn mới hiển thị timeline 4 mốc, đơn cũ hiển thị 2 mốc suy ra không lỗi.

---

## Hạ tầng Firestore cần chuẩn bị (làm trước khi kiểm thử A/C)

- Rules (deploy thủ công, repo chưa có file — nên tạo `firestore.rules` trong repo để version hóa):
  - `carts/{uid}`: read/write chỉ khi `request.auth.uid == uid`.
  - `reviews/{reviewId}`: create/update khi `request.auth.uid == resource.data.buyerId`; read công khai cho user đã đăng nhập.
  - `products`: update khi là owner/admin (rating fields cần owner-seller hoặc cho phép buyer cập nhật delta — nếu rules chặt, chuyển tính `ratingAvg` sang Cloud Function hoặc tính client-side từ `reviews` khi hiển thị, xem Rủi ro).
- Composite index: `orders(buyerId ASC, status ASC)` cho `canReview`.

## Rủi ro / điểm cần lưu ý

1. **`ratingAvg` ghi vào `products`**: nếu rules hiện chỉ cho seller sửa sản phẩm của mình thì buyer không ghi được. Phương án dự phòng (ưu tiên nếu rules chặt): không lưu aggregate, chỉ `listenReviews` và tính avg client-side ở `ProductDetail` + `SellerProfile`; badge sao trên card dùng Map aggregate từ một listener `reviews` giới hạn (chỉ khi cần). Quyết định cuối cùng khi thấy rules thực tế.
2. **Đơn tách theo seller**: một lần checkout có thể tạo nhiều order → tổng tiền hiển thị ở Checkout là tổng toàn giỏ, còn từng order chỉ phần của seller tương ứng. Ghi rõ trên UI ("Đơn được tách theo người bán").
3. **Ảnh base64** làm document phình to (giới hạn 1MB/doc). Giữ đúng ngưỡng 850KB đã có và nén 720px/JPEG 0.5.
4. **Sắp xếp client-side** phụ thuộc việc `createdAt` được giữ lại trong `clean()`; sản phẩm cũ thiếu `createdAt` sẽ rơi xuống cuối khi sort "Mới nhất".
5. `listenPosts` phân trang cần giữ `lastDoc` trong ref — reset khi đăng/xóa bài để tránh trùng.

## Kiểm thử

- `npx tsc --noEmit` (không có script typecheck; `bun` không có trên máy, dùng npm).
- `npx expo lint`.
- Chạy web: `npx expo start --web` — đi qua: đăng ký 2 tài khoản (buyer + seller) → seller đăng 2 sản phẩm (ảnh từ thư viện trên web) → buyer thêm giỏ, đổi số lượng, đặt hàng → seller xác nhận gửi → buyer "Đã nhận hàng" → buyer đánh giá → sửa hồ sơ → mở gian hàng seller.
- Kiểm tra thông báo deep-link và trạng thái lỗi mạng (DevTools Offline).

## Ngoài phạm vi

- Thanh toán online (chỉ COD), phân trang sản phẩm, đổi email/mật khẩu, wishlist, upload ảnh lên Firebase Storage (vẫn base64).
