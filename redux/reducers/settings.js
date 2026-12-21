// redux/reducers/settings.js — Cài đặt giao diện và đồng hồ.
import {
  TOGGLE_DARK_MODE,
  SET_DARK_MODE,
  TOGGLE_TIMER,
} from '../ActionTypes';

// Mặc định: Dark Mode BẬT; đồng hồ 15s/lượt TẮT.
const initialState = {
  darkMode: true,
  timerEnabled: false,
};

export const SettingsReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    // Đảo darkMode (nút ☀️/🌙 trong Drawer hoặc switch trong Profile).
    case TOGGLE_DARK_MODE:
      return { ...state, darkMode: !state.darkMode };
    // Gán trực tiếp darkMode (được định nghĩa sẵn, UI hiện không dùng).
    case SET_DARK_MODE:
      return { ...state, darkMode: Boolean(action.payload) };
    // Đảo timerEnabled: khi bật, GameComponent chạy setInterval đếm ngược 15s.
    case TOGGLE_TIMER:
      return { ...state, timerEnabled: !state.timerEnabled };
    default:
      return state;
  }
};

export default SettingsReducer;
