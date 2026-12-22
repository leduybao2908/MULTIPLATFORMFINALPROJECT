import { Alert, Platform } from 'react-native';
import { showToast } from './toast';

/** Thông báo không chặn thao tác; lỗi vẫn đọc được nhưng không cần bấm OK. */
export function notify(title: string, message?: string) {
  const text = `${title} ${message ?? ''}`.toLowerCase();
  const kind = /(lỗi|không |thất bại|failed)/.test(text)
    ? 'error'
    : /(thành công|xong|đã |cảm ơn)/.test(text)
      ? 'success'
      : 'info';
  showToast(title, message, kind);
}

export function confirmAction(
  title: string,
  message: string,
  confirmText: string,
  onConfirm: () => void
) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Hủy', style: 'cancel' },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ]);
}