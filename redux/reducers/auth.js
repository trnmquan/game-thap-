// redux/reducers/auth.js — Quản lý người dùng hiện tại (trong app này luôn là guest).

// Import các action type liên quan đến auth.
import {
  LOGIN_REQUEST,
  LOGIN_SUCCESS,
  LOGIN_FAILURE,
  REGISTER_REQUEST,
  REGISTER_SUCCESS,
  REGISTER_FAILURE,
  LOGIN_GUEST,
  LOGOUT,
  RESTORE_SESSION,
  UPDATE_PROFILE_REQUEST,
  UPDATE_PROFILE_SUCCESS,
  UPDATE_PROFILE_FAILURE,
  SET_REMEMBER_ME,
} from '../ActionTypes';

// State mặc định: chưa có user, không loading, không lỗi, rememberMe=true.
const initialState = {
  currentUser: null,
  errMess: null,
  loading: false,
  rememberMe: true, // true → persistor giữ currentUser khi rehydrate.
  restored: false,  // Đánh dấu đã khôi phục session hay chưa.
};

// AuthReducer là pure function: nhận (state, action) → trả state mới.
export const AuthReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    // 3 action "bắt đầu" đều bật loading và xóa lỗi cũ.
    case LOGIN_REQUEST:
    case REGISTER_REQUEST:
    case UPDATE_PROFILE_REQUEST:
      return { ...state, loading: true, errMess: null };

    // Đăng nhập/đăng ký thành công → thay currentUser bằng payload đã sanitize.
    case LOGIN_SUCCESS:
    case REGISTER_SUCCESS:
      return { ...state, loading: false, errMess: null, currentUser: action.payload };

    // Cập nhật hồ sơ thành công → thay currentUser bằng user mới (guest chỉ đổi avatar).
    case UPDATE_PROFILE_SUCCESS:
      return { ...state, loading: false, errMess: null, currentUser: action.payload };

    // 3 action thất bại → tắt loading, lưu thông báo lỗi.
    case LOGIN_FAILURE:
    case REGISTER_FAILURE:
    case UPDATE_PROFILE_FAILURE:
      return { ...state, loading: false, errMess: action.payload };

    // Tạo user khách: cố định id='guest', tên 'Khách', avatar '👤', isGuest=true.
    case LOGIN_GUEST:
      return {
        ...state,
        loading: false,
        errMess: null,
        currentUser: {
          id: 'guest',
          username: 'guest',
          displayName: 'Khách',
          avatar: '👤',
          isGuest: true,
        },
      };

    // Khôi phục session từ bên ngoài (RESTORE_SESSION) → gán user + đánh dấu restored.
    case RESTORE_SESSION:
      return { ...state, currentUser: action.payload || null, restored: true };

    // Đăng xuất → xóa user, xóa lỗi, tắt loading (lịch sử local vẫn giữ ở slice matches).
    case LOGOUT:
      return { ...state, currentUser: null, errMess: null, loading: false };

    // Đổi cờ ghi nhớ đăng nhập (transform persist sẽ đọc lúc rehydrate).
    case SET_REMEMBER_ME:
      return { ...state, rememberMe: Boolean(action.payload) };

    // Action không liên quan → giữ nguyên state.
    default:
      return state;
  }
};

export default AuthReducer;
