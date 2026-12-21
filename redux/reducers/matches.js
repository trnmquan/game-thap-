// redux/reducers/matches.js — Lịch sử trận + trạng thái tải/xóa.

// Import action type liên quan đến matches và LOGOUT.
import {
  FETCH_MATCHES_REQUEST,
  FETCH_MATCHES_SUCCESS,
  FETCH_MATCHES_FAILURE,
  ADD_MATCH,
  DELETE_MATCH_REQUEST,
  DELETE_MATCH_SUCCESS,
  DELETE_MATCH_FAILURE,
  LOGOUT,
} from '../ActionTypes';

// State mặc định: danh sách rỗng, không loading, không lỗi, không có trận nào đang xóa.
const initialState = {
  matches: [],
  loading: false,
  errMess: null,
  pendingDeleteId: null,
};

export const MatchesReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    // Bắt đầu fetch → bật loading, xóa lỗi cũ.
    case FETCH_MATCHES_REQUEST:
      return { ...state, loading: true, errMess: null };

    // Fetch thành công:
    case FETCH_MATCHES_SUCCESS: {
      // Giữ lại các trận local (id bắt đầu 'local-') có trên máy...
      const local = state.matches.filter((m) => String(m.id).startsWith('local-'));
      // ...lấy id server để loại bỏ trận local trùng (trước đó đã POST thành công).
      const serverIds = new Set(action.payload.map((m) => String(m.id)));
      const merged = [...action.payload, ...local.filter((m) => !serverIds.has(String(m.id)))];
      // Sắp xếp mới nhất trước theo createdAt.
      merged.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return { ...state, loading: false, errMess: null, matches: merged };
    }

    // Fetch lỗi → tắt loading, lưu errMess để HistoryComponent hiện banner offline.
    case FETCH_MATCHES_FAILURE:
      return { ...state, loading: false, errMess: action.payload };

    // Thêm trận: nếu trùng id thì thay bản cũ, ngược lại chèn đầu danh sách.
    case ADD_MATCH: {
      const exists = state.matches.some((m) => m.id === action.payload.id);
      const matches = exists
        ? state.matches.map((m) => (m.id === action.payload.id ? action.payload : m))
        : [action.payload, ...state.matches];
      return { ...state, matches };
    }

    // Bắt đầu xóa → lưu id đang xóa (để UI có thể hiện trạng thái nếu cần).
    case DELETE_MATCH_REQUEST:
      return { ...state, pendingDeleteId: action.payload };

    // Xóa thành công → lọc bỏ trận có id tương ứng.
    case DELETE_MATCH_SUCCESS:
      return {
        ...state,
        pendingDeleteId: null,
        matches: state.matches.filter((m) => String(m.id) !== String(action.payload)),
      };

    // Xóa lỗi → clear pendingDeleteId, lưu errMess.
    case DELETE_MATCH_FAILURE:
      return { ...state, pendingDeleteId: null, errMess: action.payload };

    // Logout: cố tình GIỮ lịch sử local để guest/session sau vẫn xem được; chỉ xóa lỗi.
    case LOGOUT:
      return { ...state, errMess: null, pendingDeleteId: null };

    default:
      return state;
  }
};

export default MatchesReducer;
