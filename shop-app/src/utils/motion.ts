import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Theo dõi thiết lập giảm chuyển động của hệ điều hành để tôn trọng lựa chọn của người dùng. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (alive) setReduced(value);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      setReduced(value);
    });

    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
