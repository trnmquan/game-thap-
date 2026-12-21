// Danh sách avatar mẫu (emoji) dùng cho hồ sơ người chơi và P2.
// Có thể thay bằng URL ảnh nếu muốn dùng Avatar source={{ uri }}.
export const AVATARS = [
  '🙂',       // Mặc định.
  '😎',
  '🤓',
  '🥳',
  '🤖',       // Biểu tượng bot (cũng dùng cho trận đấu Bot trong lịch sử).
  '👨‍🚀',
  '👩‍🚀',
  '🧙',
  '🦊',
  '🐼',
  '🦁',
  '🐯',
  '🐸',
  '🐙',
  '⚔️',
  '🏆',
];

export const BOT_AVATAR = '🤖';    // Avatar bot trong lịch sử.
export const GUEST_AVATAR = '👤';  // Avatar user khách.

/** Nhận diện chuỗi ảnh (base64 từ camera / file / http) thay vì emoji. */
export function isImageAvatar(value) {
  if (!value || typeof value !== 'string') return false;
  return (
    value.startsWith('data:image') ||
    value.startsWith('file://') ||
    value.startsWith('http://') ||
    value.startsWith('https://')
  );
}

/** Chuẩn hóa avatar: ảnh thì giữ nguyên; emoji lạ thì trả về fallback. */
export function getAvatar(value, fallback) {
  if (isImageAvatar(value)) return value;
  return AVATARS.indexOf(value) >= 0 ? value : fallback;
}
