/**
 * Cấu hình địa chỉ API json-server.
 *
 * Chuyển nhanh giữa 2 chế độ bằng cách đổi API_MODE:
 *  - 'lan'    : json-server chạy trên máy tính trong cùng mạng Wi-Fi.
 *               Dùng IP LAN của máy chạy server (KHÔNG dùng localhost vì
 *               điện thoại sẽ gọi tới chính nó).
 *               Chạy: json-server --watch db.json --host 0.0.0.0 --port 3000
 *  - 'render' : backend deploy trên Render Free Tier.
 *
 * LƯU Ý RENDER FREE TIER:
 *  - Có cold start: request đầu sau lúc container ngủ có thể mất 30-60s.
 *  - db.json nằm trong container, bị RESET khi container ngủ/restart
 *    (không có persistent disk). Chỉ dùng để demo/bài tập.
 */

// Chế độ đang dùng: 'render' = gọi backend Render; đổi lại thành 'lan' nếu chạy json-server trong Wi-Fi.
const API_MODE = 'render';

// ⚠️ Thay bằng IP LAN của máy chạy json-server (lệnh ipconfig trên Windows).
const LAN_URL = 'http://192.168.1.115:3000';

// URL backend Render thật (service 'game-thap-1' trên dashboard; domain cũ misere-nim-api đã trả 404).
const RENDER_URL = 'https://game-thap-1.onrender.com';

// baseUrl được chọn theo API_MODE.
export const baseUrl = API_MODE === 'render' ? RENDER_URL : LAN_URL;

// API tổng hợp 2 endpoint dùng trong app.
export const API = {
  users: `${baseUrl}/users`,     // GET/POST/PATCH user (mock auth).
  matches: `${baseUrl}/matches`, // GET/POST/DELETE lịch sử trận.
};

// Avatar mặc định khi user không có avatar hợp lệ.
export const avatarFallback = '🙂';

export default baseUrl;
