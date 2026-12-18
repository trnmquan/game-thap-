// redux/reducers/opponents.js
// Lưu avatar Người chơi 2 + danh sách đối thủ gần đây (tối đa 5) để chọn lại nhanh.
import { SET_PLAYER2_AVATAR, ADD_RECENT_OPPONENT } from '../ActionTypes';

const MAX_RECENT = 5;

const initialState = {
  player2Avatar: null,
  recentOpponents: [], // [{ name, avatar }]
};

export const OpponentsReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    case SET_PLAYER2_AVATAR:
      return { ...state, player2Avatar: action.payload };

    case ADD_RECENT_OPPONENT: {
      const entry = action.payload;
      if (!entry || !entry.name) return state;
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
