// redux/reducers/opponents.js — Lưu avatar P2 + đối thủ gần đây (tối đa 5).
import { SET_PLAYER2_AVATAR, ADD_RECENT_OPPONENT } from '../ActionTypes';

const MAX_RECENT = 5; // Giới hạn số đối thủ hiển thị lại ở màn Home.

const initialState = {
  player2Avatar: null,       // Emoji hoặc data URI base64.
  recentOpponents: [],       // Mỗi phần tử: { name, avatar } — KHÔNG lưu moves/base64 trùng lặp.
};

export const OpponentsReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    // Chạm chọn avatar ở Home → lưu lại để các màn khác dùng chung.
    case SET_PLAYER2_AVATAR:
      return { ...state, player2Avatar: action.payload };

    // Thêm đối thủ vào đầu danh sách:
    case ADD_RECENT_OPPONENT: {
      const entry = action.payload;
      if (!entry || !entry.name) return state; // Bỏ qua entry không có tên.
      // Xóa entry cũ cùng tên để tránh nhân bản, rồi chèn entry mới lên đầu.
      const others = state.recentOpponents.filter((o) => o.name !== entry.name);
      return {
        ...state,
        recentOpponents: [{ name: entry.name, avatar: entry.avatar || null }, ...others].slice(0, MAX_RECENT),
      };
    }

    default:
      return state;
  }
};

export default OpponentsReducer;
