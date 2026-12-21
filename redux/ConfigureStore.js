/**
 * redux/ConfigureStore.js
 * Tạo Redux store theo kiểu classic (createStore) có:
 *   - combineReducers: 5 slice độc lập.
 *   - redux-persist + AsyncStorage: tự động lưu state xuống máy và đọc lại lúc mở app.
 *   - redux-thunk: cho phép action creator trả về function (gọi API).
 *   - redux-logger: log action trong lúc dev (chỉ chạy khi __DEV__).
 */
import { createStore, applyMiddleware, combineReducers } from 'redux';
import { thunk } from 'redux-thunk'; // cú pháp v3 cho redux-thunk >= 3.
import { createLogger } from 'redux-logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { persistStore, persistReducer } from 'redux-persist';

// LƯU Ý: persistCombineReducers chỉ có ở redux-persist v4/v5.
// Với v6 (bản expo install hiện nay) dùng persistReducer(combineReducers(...)).

// 5 reducer tương ứng 5 slice trong state: auth, matches, game, settings, opponents.
import AuthReducer from './reducers/auth';
import MatchesReducer from './reducers/matches';
import GameReducer from './reducers/game';
import SettingsReducer from './reducers/settings';
import OpponentsReducer from './reducers/opponents';

// Bản đồ slice → reducer; combineReducers sẽ gom thành root state.
const reducers = {
  auth: AuthReducer,           // Người dùng hiện tại (guest), loading, errMess, rememberMe.
  matches: MatchesReducer,     // Lịch sử trận + trạng thái tải/xóa.
  game: GameReducer,           // Ván đang chơi (bàn cờ, lịch sử nước đi, kết quả).
  settings: SettingsReducer,   // darkMode, timerEnabled.
  opponents: OpponentsReducer, // Avatar P2 + danh sách đối thủ gần đây.
};

/**
 * Transform root-state trước khi ghi xuống AsyncStorage.
 * in(rootState) chạy lúc rehydrate (đọc lại): 
 *   - nếu rememberMe === false → xóa currentUser (không tự đăng nhập).
 *   - luôn xóa errMess/loading cũ để app không mở ra với thông báo lỗi cũ.
 * out(rootState) giữ nguyên khi ghi xuống.
 * Password đã bị sanitizeUser() cắt ở ActionCreators trước khi vào store.
 */
const authSessionTransform = {
  in: (rootState) => {
    if (!rootState || !rootState.auth) return rootState; // Không có slice auth → trả nguyên.
    const auth = rootState.auth;
    return {
      ...rootState,
      auth: {
        ...auth,
        currentUser: auth.rememberMe === false ? null : auth.currentUser,
        errMess: null,  // Không rehydrate lỗi cũ sau khi mở lại app.
        loading: false, // Không rehydrate trạng thái loading dở.
      },
    };
  },
  out: (rootState) => rootState, // Khi ghi xuống thì giữ nguyên state.
};

// Cấu hình persist: key AsyncStorage, storage engine, whitelist và transform.
const persistConfig = {
  key: 'root',                 // Tất cả dữ liệu nằm dưới key AsyncStorage 'persist:root'.
  storage: AsyncStorage,       // Dùng AsyncStorage làm nơi lưu (có sẵn trong Expo).
  whitelist: ['auth', 'matches', 'game', 'settings', 'opponents'], // Lưu cả 5 slice.
  transforms: [authSessionTransform], // Áp dụng transform ở trên lúc đọc lại.
};

// rootReducer = combineReducers bọc trong persistReducer.
const rootReducer = persistReducer(persistConfig, combineReducers(reducers));

// Logger chỉ log trong dev (predicate trả true khi __DEV__).
const logger = createLogger({
  collapsed: true, // Gộp action thành 1 dòng cho dễ đọc.
  predicate: () => typeof __DEV__ !== 'undefined' && __DEV__,
});

/** Tạo store + persistor. App.js gọi hàm này 1 lần lúc module được load. */
export const configureStore = () => {
  const store = createStore(rootReducer, applyMiddleware(thunk, logger)); // Thunk trước, logger sau.
  const persistor = persistStore(store); // Bắt đầu đọc AsyncStorage → rehydrate.
  return { store, persistor };
};

export default configureStore;
