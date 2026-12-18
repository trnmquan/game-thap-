// redux/ConfigureStore.js
import { createStore, applyMiddleware, combineReducers } from 'redux';
import { thunk } from 'redux-thunk'; // bắt buộc: cú pháp v3 cho redux-thunk >= 3
import { createLogger } from 'redux-logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { persistStore, persistReducer } from 'redux-persist';

// LƯU Ý: `persistCombineReducers` chỉ tồn tại ở redux-persist v4/v5.
// Với v6 (bản `npx expo install` hiện nay) dùng persistReducer(combineReducers(...)).
import AuthReducer from './reducers/auth';
import MatchesReducer from './reducers/matches';
import GameReducer from './reducers/game';
import SettingsReducer from './reducers/settings';
import OpponentsReducer from './reducers/opponents';

const reducers = {
  auth: AuthReducer,
  matches: MatchesReducer,
  game: GameReducer,
  settings: SettingsReducer,
  opponents: OpponentsReducer,
};

// Tắt "Ghi nhớ đăng nhập" => KHÔNG persist currentUser (transform root-state).
// Password đã bị loại ở ActionCreators.sanitizeUser trước khi vào store.
const authSessionTransform = {
  in: (rootState) => {
    if (!rootState || !rootState.auth) return rootState;
    const auth = rootState.auth;
    return {
      ...rootState,
      auth: {
        ...auth,
        currentUser: auth.rememberMe === false ? null : auth.currentUser,
        errMess: null,  // không rehydrate lỗi cũ sau khi mở lại app
        loading: false, // không rehydrate trạng thái loading dở
      },
    };
  },
  out: (rootState) => rootState,
};

const persistConfig = {
  key: 'root',
  storage: AsyncStorage,
  whitelist: ['auth', 'matches', 'game', 'settings', 'opponents'],
  transforms: [authSessionTransform],
};

const rootReducer = persistReducer(persistConfig, combineReducers(reducers));

const logger = createLogger({
  collapsed: true,
  predicate: () => typeof __DEV__ !== 'undefined' && __DEV__,
});

export const configureStore = () => {
  const store = createStore(rootReducer, applyMiddleware(thunk, logger));
  const persistor = persistStore(store);
  return { store, persistor };
};

export default configureStore;
