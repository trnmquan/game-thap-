// redux/reducers/matches.js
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

const initialState = {
  matches: [],
  loading: false,
  errMess: null,
  pendingDeleteId: null,
};

export const MatchesReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    case FETCH_MATCHES_REQUEST:
      return { ...state, loading: true, errMess: null };

    case FETCH_MATCHES_SUCCESS: {
      // Merge các trận local (Guest / offline) vào dữ liệu server, bỏ trùng id.
      const local = state.matches.filter((m) => String(m.id).startsWith('local-'));
      const serverIds = new Set(action.payload.map((m) => String(m.id)));
      const merged = [...action.payload, ...local.filter((m) => !serverIds.has(String(m.id)))];
      merged.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return { ...state, loading: false, errMess: null, matches: merged };
    }

    case FETCH_MATCHES_FAILURE:
      return { ...state, loading: false, errMess: action.payload };

    case ADD_MATCH: {
      const exists = state.matches.some((m) => m.id === action.payload.id);
      const matches = exists
        ? state.matches.map((m) => (m.id === action.payload.id ? action.payload : m))
        : [action.payload, ...state.matches];
      return { ...state, matches };
    }

    case DELETE_MATCH_REQUEST:
      return { ...state, pendingDeleteId: action.payload };

    case DELETE_MATCH_SUCCESS:
      return {
        ...state,
        pendingDeleteId: null,
        matches: state.matches.filter((m) => String(m.id) !== String(action.payload)),
      };

    case DELETE_MATCH_FAILURE:
      return { ...state, pendingDeleteId: null, errMess: action.payload };

    case LOGOUT:
      // Giữ lịch sử local để Guest/session sau vẫn xem được, nhưng xóa lỗi cũ.
      return { ...state, errMess: null, pendingDeleteId: null };

    default:
      return state;
  }
};

export default MatchesReducer;
