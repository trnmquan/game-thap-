/**
 * shared/theme.js
 * Bảng màu tập trung cho toàn app (Dark / Light).
 * Dùng: const t = getTheme(darkMode);
 */

export const DARK_THEME = {
  isDark: true,
  // Nền & thẻ
  background: '#0f172a',
  surface: '#1e293b',
  surfaceAlt: '#334155',
  border: '#334155',
  shadow: '#000000',
  // Chữ
  text: '#f8fafc',
  textMuted: '#94a3b8',
  placeholder: '#64748b',
  // Nhấn & trạng thái
  primary: '#818cf8',
  primaryStrong: '#4f46e5',
  primaryText: '#ffffff',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f87171',
  overlay: 'rgba(2,6,23,0.8)',
  // Header & Drawer
  headerBg: '#0f172a',
  headerTint: '#f8fafc',
  drawerBg: '#0f172a',
  drawerActiveBg: '#312e81',
  drawerActiveTint: '#818cf8',
  drawerInactiveTint: '#94a3b8',
  statusBarStyle: 'light-content',
  // Bàn chơi
  boardBg: '#0b1220',
  boardShell: '#111827',
  poleColor: '#78350f',
  baseColor: '#9a3412',
  diskColors: [
    { main: '#f97316', dark: '#9a3412', light: '#fdba74' },
    { main: '#14b8a6', dark: '#115e59', light: '#99f6e4' },
    { main: '#a855f7', dark: '#6b21a8', light: '#d8b4fe' },
  ],
  previewCutBg: '#7f1d1d',
  previewCutText: '#fecaca',
  hintBorder: '#fde047',
  // Khác
  timerTrack: '#334155',
  switchTrackOff: '#475569',
};

export const LIGHT_THEME = {
  isDark: false,
  // Nền & thẻ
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
  statusBarStyle: 'dark-content',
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

export function getTheme(isDark) {
  return isDark ? DARK_THEME : LIGHT_THEME;
}

export default getTheme;
