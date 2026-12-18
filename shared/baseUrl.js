/**
 * Cấu hình địa chỉ API json-server.
 *
 * CHuyển nhanh giữa 2 chế độ bằng cách đổi giá trị API_MODE:
 *  - 'lan'    : json-server chạy trên máy tính trong cùng mạng Wi-Fi.
 *               Dùng IP LAN của máy chạy server (không dùng localhost vì
 *               điện thoại sẽ gọi tới chính nó).
 *               Chạy: json-server --watch db.json --host 0.0.0.0 --port 3000
 *  - 'render' : backend deploy trên Render Free Tier.
 *
 * LƯU Ý RENDER FREE TIER:
 *  - Có cold start: request đầu tiên sau lúc container ngủ có thể mất 30-60s.
 *  - db.json nằm trong container, sẽ bị RESET về dữ liệu gốc khi container
 *    ngủ/restart (không có persistent disk). Chỉ dùng để demo/bài tập.
 */
const API_MODE = 'lan'; // đổi thành 'render' khi dùng backend Render

const LAN_URL = 'http://192.168.1.115:3000'; // <-- thay bằng IP LAN máy bạn (cổng json-server)
const RENDER_URL = 'https://misere-nim-api.onrender.com'; // <-- thay bằng URL Render của bạn

export const baseUrl = API_MODE === 'render' ? RENDER_URL : LAN_URL;

export const API = {
  users: `${baseUrl}/users`,
  matches: `${baseUrl}/matches`,
};

export const avatarFallback = '🙂';

export default baseUrl;
