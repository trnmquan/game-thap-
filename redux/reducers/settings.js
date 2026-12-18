// redux/reducers/settings.js
import {
  TOGGLE_DARK_MODE,
  SET_DARK_MODE,
  TOGGLE_TIMER,
} from '../ActionTypes';

const initialState = {
  darkMode: true,      // mặc định Dark Mode theo yêu cầu
  timerEnabled: false, // có thể bật trong Hồ sơ & Cài đặt
};

export const SettingsReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    case TOGGLE_DARK_MODE:
      return { ...state, darkMode: !state.darkMode };
    case SET_DARK_MODE:
      return { ...state, darkMode: Boolean(action.payload) };
    case TOGGLE_TIMER:
      return { ...state, timerEnabled: !state.timerEnabled };
    default:
      return state;
  }
};

export default SettingsReducer;
