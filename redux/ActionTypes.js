/**
 * redux/ActionTypes.js — khai báo TẤT CẢ action type dùng trong app.
 * Việc dùng hằng thay vì chuỗi trực tiếp giúp tránh typo và dễ search.
 * Nhóm theo 5 slice Redux + nhóm Opponents.
 */

// ── Auth: đăng nhập / đăng ký / guest / session / cập nhật hồ sơ ──
export const LOGIN_REQUEST = 'LOGIN_REQUEST';           // Bắt đầu gọi API login → loading=true.
export const LOGIN_SUCCESS = 'LOGIN_SUCCESS';           // Login thành công → lưu currentUser.
export const LOGIN_FAILURE = 'LOGIN_FAILURE';           // Login thất bại → lưu errMess.
export const REGISTER_REQUEST = 'REGISTER_REQUEST';     // Bắt đầu gọi API đăng ký.
export const REGISTER_SUCCESS = 'REGISTER_SUCCESS';     // Đăng ký thành công → lưu currentUser.
export const REGISTER_FAILURE = 'REGISTER_FAILURE';     // Đăng ký thất bại → lưu errMess.
export const LOGIN_GUEST = 'LOGIN_GUEST';               // Tự tạo user khách    i mở app.
export const LOGOUT = 'LOGOUT';                         // Xóa currentUser (giữ lịch sử local).
export const RESTORE_SESSION = 'RESTORE_SESSION';       // Khôi phục session cũ (dùng khi cần).
export const UPDATE_PROFILE_REQUEST = 'UPDATE_PROFILE_REQUEST'; // Bắt đầu cập nhật hồ sơ.
export const UPDATE_PROFILE_SUCCESS = 'UPDATE_PROFILE_SUCCESS'; // Cập nhật hồ sơ xong → thay currentUser.
export const UPDATE_PROFILE_FAILURE = 'UPDATE_PROFILE_FAILURE'; // Cập nhật hồ sơ lỗi → errMess.

// ── Matches: lịch sử trận ──
export const FETCH_MATCHES_REQUEST = 'FETCH_MATCHES_REQUEST';   // Bắt đầu tải lịch sử → loading=true.
export const FETCH_MATCHES_SUCCESS = 'FETCH_MATCHES_SUCCESS';   // Tải xong → merge server + local.
export const FETCH_MATCHES_FAILURE = 'FETCH_MATCHES_FAILURE';   // Tải lỗi → errMess (hiện banner offline).
export const ADD_MATCH = 'ADD_MATCH';                           // Thêm 1 trận vào danh sách (local hoặc server).
export const DELETE_MATCH_REQUEST = 'DELETE_MATCH_REQUEST';     // Đánh dấu đang xóa (pendingDeleteId).
export const DELETE_MATCH_SUCCESS = 'DELETE_MATCH_SUCCESS';     // Xóa trận khỏi danh sách.
export const DELETE_MATCH_FAILURE = 'DELETE_MATCH_FAILURE';     // Xóa thất bại → errMess.

// ── Game: trạng thái ván chơi ──
export const START_GAME = 'START_GAME';           // Tạo ván mới từ config (piles, turn, startedAt).
export const APPLY_MOVE = 'APPLY_MOVE';           // Thực hiện nước đi: đổi piles, ghi history/moves, đổi lượt.
export const UNDO_MOVE = 'UNDO_MOVE';             // Hoàn tác nước cuối (khôi phục pilesBefore, trả lượt).
export const SET_TURN = 'SET_TURN';               // Đổi lượt đi thủ công (để dành).
export const FINISH_GAME = 'FINISH_GAME';         // Kết thúc ván: active=false, lưu winner/result.
export const USE_HINT = 'USE_HINT';               // Tiêu 1 lượt gợi ý (tối đa 2).
export const RESET_GAME = 'RESET_GAME';           // Trở về emptyGame (khi về Home / đổi thiết lập).
export const RESTORE_GAME = 'RESTORE_GAME';       // Inject state ván cũ (dùng với persisted state).

// ── Settings: giao diện & timer ──
export const TOGGLE_DARK_MODE = 'TOGGLE_DARK_MODE'; // Đảo trạng thái darkMode.
export const SET_DARK_MODE = 'SET_DARK_MODE';       // Gán trực tiếp darkMode (không dùng ở UI hiện tại).
export const TOGGLE_TIMER = 'TOGGLE_TIMER';         // Bật/tắt đồng hồ 15s/lượt.
export const SET_REMEMBER_ME = 'SET_REMEMBER_ME';   // Ghi nhớ đăng nhập (transform persist đọc giá trị này).

// ── Opponents: đối thủ gần đây ──
export const SET_PLAYER2_AVATAR = 'SET_PLAYER2_AVATAR';   // Lưu avatar P2 đã chọn (emoji hoặc base64).
export const ADD_RECENT_OPPONENT = 'ADD_RECENT_OPPONENT'; // Thêm đối thủ vào danh sách gần đây (tối đa 5).
