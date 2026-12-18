// Danh sách avatar mẫu (emoji) dùng cho hồ sơ người chơi.
// Có thể thay bằng URL ảnh nếu muốn dùng Avatar source={{ uri }}.
export const AVATARS = [
  '🙂',
  '😎',
  '🤓',
  '🥳',
  '🤖',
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

export const BOT_AVATAR = '🤖';
export const GUEST_AVATAR = '👤';

/** Chuỗi ảnh (base64 / file / http) thay vì emoji. */
export function isImageAvatar(value) {
  if (!value || typeof value !== 'string') return false;
  return (
    value.startsWith('data:image') ||
    value.startsWith('file://') ||
    value.startsWith('http://') ||
    value.startsWith('https://')
  );
}

export function getAvatar(value, fallback) {
  if (isImageAvatar(value)) return value;
  return AVATARS.indexOf(value) >= 0 ? value : fallback;
}
