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

export function getAvatar(value, fallback) {
  return AVATARS.indexOf(value) >= 0 ? value : fallback;
}
