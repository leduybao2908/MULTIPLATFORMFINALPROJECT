import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert, Platform } from 'react-native';

const MAX_WIDTH = 720;
const WEB_MAX_SIZE = 900 * 1024;

async function toDataUriNative(uri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: MAX_WIDTH });
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.5, base64: true });
  return `data:image/jpeg;base64,${out.base64}`;
}

/**
 * Trên web, ảnh lấy từ thư viện có URI dạng blob: — ImageManipulator không xử lý
 * được blob URL một cách ổn định. Dùng base64 sẵn có từ picker thay thế.
 */
function toDataUriWeb(asset: ImagePicker.ImagePickerAsset): string {
  const mime = asset.mimeType ?? 'image/jpeg';
  if (!asset.base64) {
    throw new Error('Trình duyệt không trả về dữ liệu ảnh, hãy thử ảnh khác');
  }
  const dataUri = `data:${mime};base64,${asset.base64}`;
  if (dataUri.length > WEB_MAX_SIZE * 1.4) {
    throw new Error('Ảnh quá nặng, hãy chọn ảnh nhỏ hơn');
  }
  return dataUri;
}

export async function pickImages(limit = 1): Promise<string[]> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Cần quyền truy cập', 'Hãy cho phép ứng dụng truy cập thư viện ảnh trong Cài đặt.');
      return [];
    }
  }

  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    quality: Platform.OS === 'web' ? 0.7 : 1,
    base64: Platform.OS === 'web',
  });
  if (res.canceled) return [];

  if (Platform.OS === 'web') {
    return res.assets.slice(0, limit).map(toDataUriWeb);
  }

  const result: string[] = [];
  for (const asset of res.assets.slice(0, limit)) {
    result.push(await toDataUriNative(asset.uri));
  }
  return result;
}
