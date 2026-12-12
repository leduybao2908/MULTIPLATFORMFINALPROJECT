import React, { useState } from 'react';
import { ScrollView, View, Text, Platform, Alert, StyleSheet } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { addProductsBatch } from '../../service/productService';
import { parseWorkbook, ParsedRow } from '../../utils/excel';
import { formatPrice } from '../../utils/format';
import AppButton from '../../components/AppButton';
import { CARD_SHADOW, COLORS, LAYOUT, RADIUS, SPACING } from '../../theme';
import { useResponsive } from '../../utils/responsive';

export default function ImportProductsScreen({ navigation }: any) {
  const { user, role } = useAuth();
  const { gutter } = useResponsive();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!user || !can.manageProduct(role)) return null;

  const valid = rows.filter((r) => r.data);
  const invalid = rows.filter((r) => r.error);

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (res.canceled) return;
    const asset = res.assets[0];
    try {
      setReading(true);
      let wb: XLSX.WorkBook;
      if (Platform.OS === 'web') {
        const buf = await (asset.file as any).arrayBuffer();
        wb = XLSX.read(buf, { type: 'array' });
      } else {
        const { File: FsFile } = await import('expo-file-system');
        const b64 = await new FsFile(asset.uri).base64();
        wb = XLSX.read(b64, { type: 'base64' });
      }
      const parsed = parseWorkbook(wb);
      setFileName(asset.name);
      setRows(parsed);
      if (parsed.length === 0) Alert.alert('File trống', 'Không tìm thấy dòng dữ liệu nào.');
    } catch (e: any) {
      Alert.alert('Không đọc được file', e.message);
    } finally {
      setReading(false);
    }
  };

  const doImport = async () => {
    try {
      setSaving(true);
      await addProductsBatch(
        valid.map(({ data: d }) => ({
          sellerId: user.uid,
          sellerName: user.name,
          name: d!.name,
          description: d!.description,
          price: d!.price,
          stock: d!.stock,
          category: d!.category,
          images: d!.image ? [d!.image] : [],
          isActive: true,
        }))
      );
      Alert.alert('Thành công', `Đã nhập ${valid.length} sản phẩm.`);
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Lỗi', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { maxWidth: LAYOUT.maxForm, width: '100%', alignSelf: 'center', paddingHorizontal: gutter },
      ]}
    >
      <View style={styles.card}>
        <View style={styles.guide}>
          <View style={styles.guideHead}>
            <Ionicons name="information-circle" size={18} color={COLORS.primary} />
            <Text style={styles.guideTitle}>Định dạng file (.xlsx, .xls, .csv)</Text>
          </View>
          <Text style={styles.guideText}>Dòng 1 là tiêu đề, thứ tự các cột:</Text>
          <View style={styles.codeBox}>
            <Text style={styles.code}>Tên sản phẩm | Giá | Số lượng | Danh mục | Mô tả | Link ảnh</Text>
          </View>
          <Text style={styles.guideText}>Bắt buộc: Tên sản phẩm, Giá. Link ảnh là đường dẫn http (tùy chọn).</Text>
        </View>

        <AppButton
          title="Chọn file Excel"
          icon="document-attach-outline"
          variant="outline"
          onPress={pickFile}
          loading={reading}
        />

        {!!fileName && (
          <View style={styles.resultBox}>
            <Text style={styles.file}>{fileName}</Text>
            <View style={styles.statsRow}>
              <Text style={styles.ok}>Hợp lệ: {valid.length} dòng</Text>
              {invalid.length > 0 && <Text style={styles.bad}>Lỗi: {invalid.length} dòng (bỏ qua)</Text>}
            </View>

            {invalid.slice(0, 5).map((r) => (
              <Text key={r.row} style={styles.errRow}>Dòng {r.row}: {r.error}</Text>
            ))}

            {valid.slice(0, 5).map((r) => (
              <View key={r.row} style={styles.preview}>
                <Text style={styles.previewName} numberOfLines={1}>{r.data!.name}</Text>
                <Text style={styles.meta}>
                  {formatPrice(r.data!.price)} · SL {r.data!.stock} · {r.data!.category}
                </Text>
              </View>
            ))}
            {valid.length > 5 && <Text style={styles.meta}>… và {valid.length - 5} sản phẩm khác</Text>}

            <View style={{ marginTop: SPACING.sm }}>
              <AppButton
                title={`Nhập ${valid.length} sản phẩm`}
                icon="cloud-upload-outline"
                onPress={doImport}
                loading={saving}
                disabled={valid.length === 0}
              />
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingVertical: SPACING.lg, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  guide: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  guideHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  guideTitle: { fontWeight: '700', color: COLORS.text, fontSize: 14 },
  guideText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  codeBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    padding: 8,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  code: { fontWeight: '700', fontSize: 12, color: COLORS.primaryHover },
  resultBox: { marginTop: SPACING.md, gap: 6 },
  file: { fontWeight: '700', fontSize: 15, color: COLORS.text },
  statsRow: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  ok: { color: COLORS.success, fontWeight: '700', fontSize: 13 },
  bad: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
  errRow: { color: COLORS.danger, fontSize: 12 },
  preview: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  previewName: { fontWeight: '600', color: COLORS.text, fontSize: 14 },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
});
