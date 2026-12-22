import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Hiển thị danh sách theo từng trang khi người dùng cuộn tới cuối.
 * Dữ liệu gốc vẫn realtime; chỉ số lượng phần tử được render tăng dần.
 * `resetKey` đổi (đổi tab, bộ lọc, từ khóa…) sẽ quay về trang đầu.
 */
export function useIncrementalList<T>(items: T[], pageSize = 10, resetKey?: unknown) {
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [resetKey, pageSize]);

  const visible = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);
  const hasMore = visibleCount < items.length;

  const loadMore = useCallback(() => {
    setVisibleCount((count) => {
      if (count >= items.length) return count;
      return count + pageSize;
    });
  }, [items.length, pageSize]);

  return { visible, hasMore, loadMore };
}
