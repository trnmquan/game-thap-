/**
 * shared/theme.js
 * Bảng màu tập trung cho toàn app (Dark / Light).
 * Dùng ở mọi màn hình: const t = getTheme(darkMode);
 */

export const DARK_THEME = {
  isDark: true,
  // Nền & thẻ
  background: '#0f172a',      // Nền màn hình.
  surface: '#1e293b',         // Nền Card / thẻ nổi.
  surfaceAlt: '#334155',      // Nền thẻ phụ (badge, chip, avatar).
  border: '#334155',          // Viền.
  shadow: '#000000',          // Màu bóng đổ.
  // Chữ
  text: '#f8fafc',            // Chữ chính.
  textMuted: '#94a3b8',       // Chữ phụ.
  placeholder: '#64748b',     // Chữ mờ/placeholder.
  // Nhấn & trạng thái
  primary: '#818cf8',         // Màu nhấn chính.
  primaryStrong: '#4f46e5',   // Màu nút chính.
  primaryText: '#ffffff',     // Chữ trên nút chính.
  success: '#34d399',         // Trạng thái thành công.
  warning: '#fbbf24',         // Cảnh báo (blunder, vương miện).
  danger: '#f87171',          // Nguy hiểm (xóa, timer < 5s).
  overlay: 'rgba(2,6,23,0.8)', // Nền mờ của Modal.
  // Header & Drawer
  headerBg: '#0f172a',
  headerTint: '#f8fafc',
  drawerBg: '#0f172a',
  drawerActiveBg: '#312e81',
  drawerActiveTint: '#818cf8',
  drawerInactiveTint: '#94a3b8',
  statusBarStyle: 'light-content', // Chữ status bar sáng trên nền tối.
  // Bàn chơi
  boardBg: '#0b1220',         // Mặt bàn.
  boardShell: '#111827',      // Khung bàn.
  poleColor: '#78350f',       // Cọc đĩa.
  baseColor: '#9a3412',       // Đế cọc.
  diskColors: [               // 3 màu cho 3 cột (thân / viền dưới / viền sáng).
    { main: '#f97316', dark: '#9a3412', light: '#fdba74' },
    { main: '#14b8a6', dark: '#115e59', light: '#99f6e4' },
    { main: '#a855f7', dark: '#6b21a8', light: '#d8b4fe' },
  ],
  previewCutBg: '#7f1d1d',    // Nền badge "Cắt N đĩa" lúc chọn.
  previewCutText: '#fecaca',
  hintBorder: '#fde047',      // Viền disk được gợi ý.
  // Khác
  timerTrack: '#334155',      // Rãnh thanh timer.
  switchTrackOff: '#475569',  // Track Switch khi tắt.
};

export const LIGHT_THEME = {
  isDark: false,
  // Nền & thẻ (phiên bản sáng, map 1-1 với DARK_THEME)
  background: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceAlt: '#E9EEF7',
  border: '#D5DCE8',
  shadow: '#8A94A6',
  // Chữ
  text: '#141926',
  textMuted: '#5B657A',
  placeholder: '#8C96AA',
  // Nhấn & trạng thái
  primary: '#5B4FE0',
  primaryStrong: '#4f46e5',
  primaryText: '#ffffff',
  success: '#0d9f6e',
  warning: '#b45309',
  danger: '#dc2626',
  overlay: 'rgba(20,25,38,0.45)',
  // Header & Drawer
  headerBg: '#FFFFFF',
  headerTint: '#141926',
  drawerBg: '#FFFFFF',
  drawerActiveBg: '#EDEBFD',
  drawerActiveTint: '#5B4FE0',
  drawerInactiveTint: '#5B657A',
  statusBarStyle: 'dark-content', // Chữ status bar tối trên nền sáng.
  // Bàn chơi
  boardBg: '#E9EEF7',
  boardShell: '#FFFFFF',
  poleColor: '#a16207',
  baseColor: '#854d0e',
  diskColors: [
    { main: '#ea580c', dark: '#9a3412', light: '#fdba74' },
    { main: '#0d9488', dark: '#115e59', light: '#99f6e4' },
    { main: '#9333ea', dark: '#6b21a8', light: '#d8b4fe' },
  ],
  previewCutBg: '#fee2e2',
  previewCutText: '#b91c1c',
  hintBorder: '#ca8a04',
  // Khác
  timerTrack: '#D5DCE8',
  switchTrackOff: '#CBD3E1',
};

/** Chọn bảng màu theo cờ darkMode lấy từ state.settings. */
export function getTheme(isDark) {
  return isDark ? DARK_THEME : LIGHT_THEME;
}

export default getTheme;
