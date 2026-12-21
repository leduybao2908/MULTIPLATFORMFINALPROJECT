import React, { useState } from 'react';
import { ScrollView, View, Text, Platform, Pressable, StyleSheet } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../utils/permissions';
import { addProductsBatch } from '../../service/productService';
import { parseWorkbook, ParsedRow } from '../../utils/excel';
import { formatPrice } from '../../utils/format';
import { notify } from '../../utils/dialog';
import AppButton from '../../components/AppButton';
import { COLORS, LAYOUT, RADIUS, SPACING, TYPO } from '../../theme';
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
      if (parsed.length === 0) notify('File trống', 'Không tìm thấy dòng dữ liệu nào.');
    } catch (e: any) {
      notify('Không đọc được file', e.message);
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
      notify('Đã nhập', `${valid.length} sản phẩm đã được thêm vào cửa hàng.`);
      navigation.goBack();
    } catch (e: any) {
      notify('Nhập thất bại', e.message);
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
      <View style={styles.head}>
        <Text style={styles.eyebrow}>Hàng loạt</Text>
        <Text style={styles.title}>Nhập từ Excel</Text>
      </View>

      <View style={styles.guide}>
        <View style={styles.guideHead}>
          <Ionicons name="document-text-outline" size={15} color={COLORS.primary} />
          <Text style={styles.guideTitle}>Định dạng chấp nhận</Text>
        </View>
        <Text style={styles.guideText}>
          .xlsx, .xls, .csv — dòng đầu là tiêu đề, theo đúng thứ tự cột:
        </Text>
        <View style={styles.codeBox}>
          <Text style={styles.code}>
            Tên sản phẩm · Giá · Số lượng · Danh mục · Mô tả · Link ảnh
          </Text>
        </View>
        <Text style={styles.guideText}>
          Bắt buộc có Tên sản phẩm và Giá. Link ảnh là đường dẫn http, có thể để trống.
        </Text>
      </View>

      <Pressable
        onPress={pickFile}
        disabled={reading}
        style={({ hovered, pressed }: any) => [
          styles.dropZone,
          hovered && styles.dropZoneHover,
          pressed && { transform: [{ scale: 0.995 }] },
          reading && { opacity: 0.6 },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Chọn file Excel"
      >
        <View style={styles.dropIcon}>
          <Ionicons
            name={reading ? 'hourglass-outline' : 'cloud-upload-outline'}
            size={22}
            color={COLORS.primary}
          />
        </View>
        <Text style={styles.dropTitle}>{reading ? 'Đang đọc file…' : 'Chọn file dữ liệu'}</Text>
        <Text style={styles.dropMeta}>Nhấn để mở trình chọn tệp</Text>
      </Pressable>

      {!!fileName && (
        <>
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{valid.length}</Text>
              <Text style={styles.statLabel}>Hợp lệ</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.statValue, invalid.length > 0 && { color: COLORS.danger }]}>
                {invalid.length}
              </Text>
              <Text style={styles.statLabel}>Bị bỏ qua</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{rows.length}</Text>
              <Text style={styles.statLabel}>Tổng dòng</Text>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Tệp đã chọn</Text>
              <Text style={styles.fileName} numberOfLines={1}>{fileName}</Text>
            </View>

            {invalid.slice(0, 5).map((r) => (
              <View key={`e${r.row}`} style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={14} color={COLORS.danger} />
                <Text style={styles.errorText} numberOfLines={2}>
                  Dòng {r.row}: {r.error}
                </Text>
              </View>
            ))}

            {valid.slice(0, 5).map((r) => (
              <View key={`v${r.row}`} style={styles.previewRow}>
                <Text style={styles.previewName} numberOfLines={1}>{r.data!.name}</Text>
                <Text style={styles.previewMeta}>
                  {formatPrice(r.data!.price)} · SL {r.data!.stock} · {r.data!.category}
                </Text>
              </View>
            ))}
            {valid.length > 5 && (
              <Text style={styles.more}>… và {valid.length - 5} sản phẩm khác</Text>
            )}
          </View>

          <AppButton
            title={`Nhập ${valid.length} sản phẩm`}
            icon="checkmark"
            onPress={doImport}
            loading={saving}
            disabled={valid.length === 0}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingTop: SPACING.lg, paddingBottom: 40, gap: SPACING.md },
  head: { paddingHorizontal: 2 },
  eyebrow: { ...TYPO.sectionLabel, color: COLORS.primary, marginBottom: 4 },
  title: { ...TYPO.display, fontSize: 24 },
  guide: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 6,
  },
  guideHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  guideTitle: { ...TYPO.sectionLabel, color: COLORS.textSecondary },
  guideText: { ...TYPO.meta, lineHeight: 18 },
  codeBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginVertical: 2,
  },
  code: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary, lineHeight: 17 },
  dropZone: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 26,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  dropZoneHover: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  dropIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dropTitle: { ...TYPO.body, fontSize: 14, fontWeight: '700' },
  dropMeta: { ...TYPO.meta, fontSize: 11.5 },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.md,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 19, fontWeight: '800', color: COLORS.text, ...TYPO.numeric },
  statLabel: { ...TYPO.sectionLabel, fontSize: 9.5 },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 7,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: { ...TYPO.sectionLabel },
  fileName: { ...TYPO.meta, fontSize: 11.5, flex: 1, textAlign: 'right' },
  errorRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  errorText: { ...TYPO.meta, fontSize: 12, color: COLORS.danger, flex: 1, lineHeight: 17 },
  previewRow: {
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  previewName: { ...TYPO.body, fontSize: 13.5, fontWeight: '600' },
  previewMeta: { ...TYPO.meta, fontSize: 11.5, marginTop: 2 },
  more: { ...TYPO.meta, fontSize: 11.5 },
});
